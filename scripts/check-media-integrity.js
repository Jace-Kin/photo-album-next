// 扫描 public 下的媒体文件,检测"零填充损坏"(文件头全 0x00,慢盘写入中断的典型产物)
// 用法: node scripts/check-media-integrity.js
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIRS = ['public/photos', 'public/_videothumbs', 'public/_motionclips'];

function* walk(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile()) yield p;
  }
}

let total = 0, bad = [];
for (const dir of DIRS) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) continue;
  for (const f of walk(abs)) {
    total++;
    let buf;
    try { buf = Buffer.alloc(64); const fd = fs.openSync(f, 'r'); fs.readSync(fd, buf, 0, 64, 0); fs.closeSync(fd); }
    catch (e) { bad.push([f, 'unreadable: ' + e.code]); continue; }
    const st = fs.statSync(f);
    if (st.size === 0) { bad.push([f, 'empty file']); continue; }
    // 头 64 字节全 0 → 大概率整体零填充(JPEG/PNG/MP4 头部必非 0)
    if (buf.every(b => b === 0)) bad.push([f, 'zero-filled head']);
  }
}
console.log(`scanned ${total} files in ${DIRS.join(', ')}`);
if (bad.length === 0) {
  console.log('OK: no corrupted media files');
} else {
  console.log(`FOUND ${bad.length} corrupted file(s):`);
  for (const [f, why] of bad) console.log(`  [${why}] ${f}`);
  process.exit(1);
}
