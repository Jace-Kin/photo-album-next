// 点阵汉字字库生成器 —— Braille 盲文点阵(由 simhei.ttf 真实轮廓采样生成)
//
// 为什么用盲文:盲文字符(U+2800..U+28FF)在一个字符格里编码 2 列 x 4 行 = 8 个点,
// 而方块字符只能表示 1 个点。所以在【列数不变】的前提下,盲文能把像素分辨率
// 提升 横向 2 倍 x 纵向 4 倍 = 8 倍,且不会让标题折行。
//
// 依赖:fontkit(项目已有,pdfkit 的依赖)。字体:Windows 自带 simhei.ttf(黑体)。
// 用法: node scripts/gen-dotfont.js    →  重新生成 scripts/dotfont.ps1
const fontkit = require('fontkit');
const fs = require('fs');
const path = require('path');

const FONT_PATH = 'C:/Windows/Fonts/simhei.ttf';
const BRAILLE_BASE = 0x2800;
const CHARS = ['溪', '成', '长', '影', '集'];   // 「溪溪成长影集」去重

// 三档:cols = 盲文列数(等于终端列),lines = 盲文行数(像素高 = lines*4)
// 6 字标题宽度 = 6*cols + 5 间隔
const TIERS = {
  lg: { cols: 15, lines: 10, weight: 0.40 },   // ~95 列
  md: { cols: 13, lines: 9,  weight: 0.40 },   // ~83 列
  sm: { cols: 11, lines: 8,  weight: 0.40 },   // ~71 列
};

/** 字形轮廓 -> 折线段集合(细分贝塞尔;Y 负缩放做镜像,字体 Y 向上、点阵 Y 向下) */
function flattenPath(cmds, scale, ox, oy) {
  const polys = [];
  let cur = null, cx = 0, cy = 0, sx = 0, sy = 0;
  const P = (x, y) => [x * scale + ox, -y * scale + oy];
  for (const c of cmds) {
    const a = c.args || [];
    switch (c.command) {
      case 'moveTo': case 'M':
        if (cur && cur.length > 2) polys.push(cur);
        [cx, cy] = P(a[0], a[1]); sx = cx; sy = cy; cur = [[cx, cy]]; break;
      case 'lineTo': case 'l':
        if (cur) { [cx, cy] = P(a[0], a[1]); cur.push([cx, cy]); } break;
      case 'quadTo': case 'quadraticCurveTo': case 'q':
        if (cur) {
          const [qx, qy] = P(a[0], a[1]), [ex, ey] = P(a[2], a[3]);
          for (let t = 1; t <= 6; t++) { const u = t / 6, v = 1 - u;
            cur.push([v*v*cx + 2*v*u*qx + u*u*ex, v*v*cy + 2*v*u*qy + u*u*ey]); }
          [cx, cy] = [ex, ey];
        } break;
      case 'bezierTo': case 'cubicCurveTo': case 'b':
        if (cur) {
          const [c1x, c1y] = P(a[0], a[1]), [c2x, c2y] = P(a[2], a[3]), [ex, ey] = P(a[4], a[5]);
          for (let t = 1; t <= 8; t++) { const u = t / 8, v = 1 - u;
            cur.push([v*v*v*cx + 3*v*v*u*c1x + 3*v*u*u*c2x + u*u*u*ex,
                      v*v*v*cy + 3*v*v*u*c1y + 3*v*u*u*c2y + u*u*u*ey]); }
          [cx, cy] = [ex, ey];
        } break;
      case 'closePath': case 'z':
        if (cur && cur.length > 2) { cur.push([sx, sy]); polys.push(cur); }
        cur = null; cx = sx; cy = sy; break;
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
        if (px < xi + (py - yi) / (yj - yi) * (xj - xi)) inside = !inside;
      }
    }
  }
  return inside;
}

/**
 * 采样单个汉字为盲文点阵。
 * 盲文点位(U+2800 基址 + 位掩码):
 *   1=左上  4=右上 / 2=左中  5=右中 / 3=左下  6=右下 / 7=底左  8=底右
 */
function sampleGlyph(font, ch, { cols, lines, weight = 0.40, margin = 0.4 }) {
  const run = font.layout(ch);
  if (!run.glyphs.length) return null;
  const cmds = run.glyphs[0].path.commands;
  if (!cmds || !cmds.length) return null;

  const px_w = cols * 2;    // 每格 2 像素宽
  const px_h = lines * 4;   // 每格 4 像素高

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

  const availW = px_w - margin * 2, availH = px_h - margin * 2;
  const s = Math.min(availW / gw, availH / gh);
  const offX = (px_w - gw * s) / 2 - x1 * s;
  const offY = (px_h - gh * s) / 2 + y2 * s;
  const polys = flattenPath(cmds, s, offX, offY);

  const out = [];
  for (let r = 0; r < lines; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      let mask = 0;
      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          let hit = 0, tot = 0;
          for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
            const px = c * 2 + dx + (sx + 0.5) / 2;
            const py = r * 4 + dy + (sy + 0.5) / 2;
            tot++;
            if (insidePolys(polys, px, py)) hit++;
          }
          if (hit / tot >= 0.5) {
            const bitMap = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80];
            mask |= bitMap[dy * 2 + dx];
          }
        }
      }
      line += String.fromCharCode(BRAILLE_BASE + mask);
    }
    out.push(line);
  }
  return out;
}

function main() {
  const font = fontkit.openSync(FONT_PATH);
  let out = '';
  out += '# 点阵汉字字库 —— Braille 盲文点阵(由 simhei.ttf 真实轮廓采样生成)\n';
  out += '# 盲文每格编码 2x4=8 点,列数不变而像素分辨率提升 8 倍。\n';
  out += '# 三档分辨率,start-site.ps1 按终端宽度自动选档。\n';
  out += '# 重新生成: node scripts/gen-dotfont.js\n';
  out += '$script:DotFontTiers = @{\n';

  for (const [tier, cfg] of Object.entries(TIERS)) {
    out += "  '" + tier + "' = @{\n";
    out += '    Cols = ' + cfg.cols + '\n';
    out += '    Rows = ' + cfg.lines + '\n';
    for (const ch of CHARS) {
      const g = sampleGlyph(font, ch, cfg);
      if (!g) continue;
      out += "    '" + ch + "' = @(\n";
      g.forEach(row => { out += "      '" + row + "'\n"; });
      out += '    )\n';
    }
    out += '  }\n';
  }
  out += '}\n';

  // UTF-8 BOM:PS 5.1 读无 BOM 文件会按 GBK 解码,中文乱码且语法报错
  fs.writeFileSync(path.join(__dirname, 'dotfont.ps1'), '\ufeff' + out, 'utf8');
  console.log('dotfont.ps1 regenerated (braille)');
  for (const [tier, cfg] of Object.entries(TIERS)) {
    const w = 6 * cfg.cols + 5;
    console.log(`  ${tier}: ${cfg.cols}cols x ${cfg.lines}lines  title width = ${w} cols`);
  }
}

if (require.main === module) main();
module.exports = { sampleGlyph, TIERS, CHARS };
