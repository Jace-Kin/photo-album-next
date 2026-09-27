// node_modules 完整性检查(零填充损坏检测)
// 慢盘(H:)上逐个读 1398 个 package.json 实测需 ~290s,放在启动器第 1 步会把启动卡成近 5 分钟。
// 优化:用「安装标记指纹 + 24h 时间戳」做缓存 —— 同一份 node_modules 一天内只扫一次,之后启动秒过;
// pnpm/npm install 会重写 .modules.yaml / .package-lock.json,指纹随之变化,保证改动依赖后必然重扫。
// --force 跳过缓存强制全量扫;--fix 删除损坏包目录(仍返回 1,便于调用方感知需要重装)。
//
// 用法: node scripts/check-node-modules.js [--fix] [--force]
// 退出码: 0=通过(缓存命中也算), 1=发现损坏
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const NM = path.join(ROOT, 'node_modules');
const CACHE = path.join(NM, '.integrity-check.json');
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 小时
const FORCE = process.argv.includes('--force');
const FIX = process.argv.includes('--fix');

/** 缓存指纹:取安装状态文件的 mtime(装依赖必然重写它们) */
function fingerprint() {
  return ['.modules.yaml', '.package-lock.json', 'package-lock.json']
    .map((f) => path.join(NM, f))
    .filter((f) => fs.existsSync(f))
    .map((f) => {
      try { return `${path.basename(f)}:${fs.statSync(f).mtimeMs}`; } catch { return `${path.basename(f)}:?`; }
    })
    .join('|') || 'no-markers';
}

if (!fs.existsSync(NM)) {
  console.log('node_modules 不存在,跳过检查');
  process.exit(0);
}

const fp = fingerprint();
if (!FORCE) {
  try {
    const cache = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    const age = Date.now() - cache.at;
    if (cache.fp === fp && age < CACHE_TTL_MS) {
      const hours = Math.floor(age / 3600000);
      const mins = Math.floor((age % 3600000) / 60000);
      console.log(
        `OK: 依赖完整性已校验(${hours ? hours + ' 小时' : mins + ' 分钟'}前,扫描 ${cache.scanned} 个包),跳过重复扫描`,
      );
      process.exit(0);
    }
  } catch {
    /* 无缓存/缓存损坏 -> 走全量扫描 */
  }
}

function* walkJson(dir, depth) {
  if (depth > 4) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.name === '.bin' || e.name === '.cache') continue;
    if (e.isDirectory()) yield* walkJson(p, depth + 1);
    else if (e.name === 'package.json') yield p;
  }
}

const started = Date.now();
let total = 0;
const bad = [];
for (const f of walkJson(NM, 0)) {
  total++;
  let content;
  try {
    content = fs.readFileSync(f, 'utf8');
  } catch (e) {
    bad.push([f, 'unreadable: ' + e.code]);
    continue;
  }
  if (content.length > 0 && /^[\0\s]+$/.test(content.slice(0, 64))) {
    bad.push([f, 'zero-filled']);
    continue;
  }
  try { JSON.parse(content); } catch (e) {
    bad.push([f, 'invalid JSON: ' + e.message.slice(0, 60)]);
  }
}
const elapsed = Math.round((Date.now() - started) / 1000);

// 仅在通过时写缓存:发现损坏时不写,保证下次仍会全量重扫
if (bad.length === 0) {
  try {
    fs.writeFileSync(CACHE, JSON.stringify({ at: Date.now(), fp, scanned: total }));
  } catch { /* 缓存写失败不影响检查结论 */ }
}

console.log(`scanned ${total} package.json in ${elapsed}s`);
if (bad.length === 0) {
  console.log('OK: no corrupted packages');
  process.exit(0);
}
console.log(`FOUND ${bad.length} corrupted package.json:`);
const dirs = new Set();
for (const [f, why] of bad) {
  console.log(`  [${why}] ${path.relative(ROOT, f)}`);
  const rel = path.relative(NM, f).split(path.sep);
  dirs.add(rel[0].startsWith('@') ? path.join(rel[0], rel[1]) : rel[0]);
}
if (FIX) {
  console.log('\nremoving corrupted package dirs:');
  for (const d of dirs) {
    console.log('  ' + d);
    fs.rmSync(path.join(NM, d), { recursive: true, force: true });
  }
  console.log('done. Now run: npm install  (项目由 preinstall 钩子锁定 npm,勿用 pnpm/yarn) 修复');
}
process.exit(1);
