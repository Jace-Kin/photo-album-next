// 扫描 node_modules 下所有 package.json,找出零填充/解析失败的损坏包(慢盘写入中断产物)
// 用法: node scripts/check-node_modules.js [--fix]
//   --fix: 删除损坏的包目录,退出码 1(提示需要 pnpm install 修复)
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const NM = path.join(ROOT, 'node_modules');
const FIX = process.argv.includes('--fix');

function* walkJson(dir, depth) {
  if (depth > 4) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.name === '.bin' || e.name === '.pnpm' || e.name === '.cache') continue;
    if (e.isDirectory()) yield* walkJson(p, depth + 1);
    else if (e.name === 'package.json') yield p;
  }
}

let total = 0;
const bad = [];
for (const f of walkJson(NM, 0)) {
  total++;
  let content;
  try {
    content = fs.readFileSync(f, 'utf8');
  } catch (e) {
    bad.push([f, 'unreadable: ' + e.code]); continue;
  }
  if (content.length > 0 && /^[\0\s]+$/.test(content.slice(0, 64))) {
    bad.push([f, 'zero-filled']); continue;
  }
  try { JSON.parse(content); } catch (e) {
    bad.push([f, 'invalid JSON: ' + e.message.slice(0, 60)]);
  }
}

console.log(`scanned ${total} package.json under node_modules`);
if (bad.length === 0) {
  console.log('OK: no corrupted packages');
  process.exit(0);
}
console.log(`FOUND ${bad.length} corrupted package.json:`);
const dirs = new Set();
for (const [f, why] of bad) {
  console.log(`  [${why}] ${path.relative(ROOT, f)}`);
  // 损坏包所在包目录(node_modules/<pkg> 或 node_modules/@scope/pkg 的最近两层)
  const rel = path.relative(NM, f).split(path.sep);
  const dir = rel[0].startsWith('@') ? path.join(rel[0], rel[1]) : rel[0];
  dirs.add(dir);
}
if (FIX) {
  console.log('\nremoving corrupted package dirs:');
  for (const d of dirs) {
    const full = path.join(NM, d);
    console.log('  ' + d);
    fs.rmSync(full, { recursive: true, force: true });
  }
  console.log('done. Now run: pnpm install  (或 npm install) 修复');
}
process.exit(1);
