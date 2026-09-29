// 点阵汉字字库生成器 —— 从真实字体(simhei.ttf)轮廓采样汉字点阵,供 start-site.ps1 渲染大字号标题。
// 依赖:fontkit(项目已有,pdfkit 的依赖)。
// 用法: node scripts/gen-dotfont.js    →  重新生成 scripts/dotfont.ps1
//
// 原理:fontkit 取字形轮廓(绝对坐标路径)→ 细分贝塞尔为折线 → 等比缩放进格子
//       → 每格做子采样,过半即实心(抗锯齿,细笔画不断裂)。
// 注意:字体 Y 轴向上、点阵 Y 轴向下,故 Y 用【负缩放】做镜像,否则字形上下颠倒。
const fontkit = require('fontkit');
const fs = require('fs');
const path = require('path');

const FONT_PATH = 'C:/Windows/Fonts/simhei.ttf';
const CHARS = ['溪', '成', '长', '影', '集'];   // 「溪溪成长影集」去重

// 三档分辨率:按终端宽度自动选择(见 start-site.ps1 的 Get-DotTier)。
// 6 字标题宽度 = 6*Cols + 5 间隔
const TIERS = {
  lg: { cols: 15, rows: 10, weight: 0.34 },   // 高清, ~95 列
  md: { cols: 13, rows: 9,  weight: 0.35 },   // 均衡, ~83 列
  sm: { cols: 11, rows: 8,  weight: 0.36 },   // 紧凑, ~71 列
};

/** 把字形轮廓离散成折线段集合(处理二次/三次贝塞尔,细分后近似直线) */
function flattenPath(cmds, scale, ox, oy) {
  const polys = [];
  let cur = null, cx = 0, cy = 0, sx = 0, sy = 0;
  // 字体 Y 轴向上 -> 取负缩放做镜像,使字形正立
  const P = (x, y) => [x * scale + ox, -y * scale + oy];
  for (const c of cmds) {
    const a = c.args || [];
    switch (c.command) {
      case 'moveTo': case 'M': {
        if (cur && cur.length > 2) polys.push(cur);
        [cx, cy] = P(a[0], a[1]); sx = cx; sy = cy;
        cur = [[cx, cy]]; break;
      }
      case 'lineTo': case 'l': {
        if (!cur) break;
        [cx, cy] = P(a[0], a[1]); cur.push([cx, cy]); break;
      }
      case 'quadTo': case 'quadraticCurveTo': case 'q': {
        if (!cur) break;
        const [qx, qy] = P(a[0], a[1]); const [ex, ey] = P(a[2], a[3]);
        for (let t = 1; t <= 6; t++) {
          const u = t / 6, v = 1 - u;
          cur.push([v*v*cx + 2*v*u*qx + u*u*ex, v*v*cy + 2*v*u*qy + u*u*ey]);
        }
        [cx, cy] = [ex, ey]; break;
      }
      case 'bezierTo': case 'cubicCurveTo': case 'b': {
        if (!cur) break;
        const [c1x, c1y] = P(a[0], a[1]);
        const [c2x, c2y] = P(a[2], a[3]);
        const [ex, ey] = P(a[4], a[5]);
        for (let t = 1; t <= 8; t++) {
          const u = t / 8, v = 1 - u;
          cur.push([
            v*v*v*cx + 3*v*v*u*c1x + 3*v*u*u*c2x + u*u*u*ex,
            v*v*v*cy + 3*v*v*u*c1y + 3*v*u*u*c2y + u*u*u*ey,
          ]);
        }
        [cx, cy] = [ex, ey]; break;
      }
      case 'closePath': case 'z': {
        if (cur && cur.length > 2) { cur.push([sx, sy]); polys.push(cur); }
        cur = null; cx = sx; cy = sy; break;
      }
    }
  }
  if (cur && cur.length > 2) polys.push(cur);
  return polys;
}

function insidePolys(polys, px, py) {
  let inside = false;
  for (const poly of polys) {
    const n = poly.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > py) !== (yj > py)) {
        const xint = xi + (py - yi) / (yj - yi) * (xj - xi);
        if (px < xint) inside = !inside;
      }
    }
  }
  return inside;
}

/** 采样单个汉字 -> cols x rows 点阵 */
function sampleGlyph(font, ch, { cols, rows, weight = 0.36, margin = 0.6 }) {
  const run = font.layout(ch);
  if (!run.glyphs.length) return null;
  const cmds = run.glyphs[0].path.commands;
  if (!cmds || !cmds.length) return null;

  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const c of cmds) {
    const a = c.args || [];
    for (let i = 0; i + 1 < a.length; i += 2) {
      if (a[i] < x1) x1 = a[i];
      if (a[i] > x2) x2 = a[i];
      if (a[i + 1] < y1) y1 = a[i + 1];
      if (a[i + 1] > y2) y2 = a[i + 1];
    }
  }
  if (!isFinite(x1)) return null;
  const gw = x2 - x1, gh = y2 - y1;
  if (gw <= 0 || gh <= 0) return null;

  const availW = cols - margin * 2, availH = rows - margin * 2;
  const s = Math.min(availW / gw, availH / gh);
  const offX = (cols - gw * s) / 2 - x1 * s;
  // Y 轴负缩放:字形顶部(fontY=y2)映射到点阵上边距
  const offY = (rows - gh * s) / 2 + y2 * s;
  const polys = flattenPath(cmds, s, offX, offY);

  const out = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      let hit = 0, tot = 0;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
        const px = c + (sx + 0.5) / 3;
        const py = r + (sy + 0.5) / 3;
        tot++;
        if (insidePolys(polys, px, py)) hit++;
      }
      line += (hit / tot >= weight) ? '#' : '.';
    }
    out.push(line);
  }
  return out;
}

function main() {
  const font = fontkit.openSync(FONT_PATH);
  let out = '';
  out += '# 点阵汉字字库 —— 由真实字体 simhei.ttf 轮廓采样生成(非手画字形)。\n';
  out += '# 三档分辨率:lg 高清 / md 均衡 / sm 紧凑,start-site.ps1 按终端宽度自动选档。\n';
  out += '# 字符为 U+2588 全块 + 空格(半块 U+2580/U+2584 在部分控制台缺字形会显示成 ?)。\n';
  out += '# 重新生成: node scripts/gen-dotfont.js\n';
  out += '$script:DotFontTiers = @{\n';

  for (const [tier, cfg] of Object.entries(TIERS)) {
    out += "  '" + tier + "' = @{\n";
    out += '    Cols = ' + cfg.cols + '\n';
    out += '    Rows = ' + cfg.rows + '\n';
    for (const ch of CHARS) {
      const g = sampleGlyph(font, ch, cfg);
      if (!g) continue;
      out += "    '" + ch + "' = @(\n";
      g.forEach(row => { out += "      '" + row.replace(/#/g, '\u2588') + "'\n"; });
      out += '    )\n';
    }
    out += '  }\n';
  }
  out += '}\n';

  // 写 UTF-8 BOM:PS 5.1 读无 BOM 文件会按 GBK 解码,中文乱码且语法报错
  fs.writeFileSync(path.join(__dirname, 'dotfont.ps1'), '\ufeff' + out, 'utf8');
  console.log('dotfont.ps1 regenerated');
  for (const [tier, cfg] of Object.entries(TIERS)) {
    const w = 6 * cfg.cols + 5;
    console.log(`  ${tier}: ${cfg.cols}x${cfg.rows}  title width = ${w} cols`);
  }
}

if (require.main === module) main();
module.exports = { sampleGlyph, TIERS, CHARS };
