// 测试夹具（fixture）约定 —— 生产与测试共用的唯一事实源。
//
// 背景：tests/backup.test.ts 曾在真实 public/photos 下落 fixture 文件且不清理，
// 影集浏览页的 syncPhotosFromDisk 会把它们当成真照片写进 Photo 表。
// 现在约定两条防线，任一条生效就不会有测试数据漏进影集：
//   1) 夹具只允许落在 public/__test-fixtures__/ 下（tests/global-setup.ts 全程兜底删除）；
//   2) 文件名带夹具标记的一律视为夹具，sync 永不收录。
// 新增测试需要真实文件时，请走这两条约定，不要往 public/photos 里直接写。
import path from 'path'

/** 夹具专用根目录（相对 public）。syncPhotosFromDisk 只扫 public/photos 顶层，
 *  放在这里天然不会被扫到。 */
export const TEST_FIXTURE_DIR = '__test-fixtures__'

/** 夹具文件名标记。故意用现实中不存在的词，避免误伤用户真实照片。 */
export const TEST_FIXTURE_PREFIX = 'test-fixture-'

/** 历史遗留：旧版 backup.test.ts 用 test-backup-{a,b,c...} 落文件，且已被 sync 收录过，
 *  需一并拦截/清理，故按前缀匹配而非枚举具体名字。 */
const LEGACY_TEST_PREFIX = 'test-backup-'

/** 文件名（可含派生后缀，如 test-fixture-a.jpg.motion.mp4）是否属于测试夹具。 */
export function isTestFixtureName(name: string): boolean {
  return name.startsWith(TEST_FIXTURE_PREFIX) || name.startsWith(LEGACY_TEST_PREFIX)
}

/** 是否为测试夹具的 web 路径（以 / 开头，如 /photos/test-fixture-a.jpg）。 */
export function isTestFixtureWebPath(webPath: string): boolean {
  const rel = webPath.replace(/^\/+/, '')
  // 路径中含夹具专用目录，或文件名带夹具标记（含 _motionclips / _videothumbs 派生件）
  return rel.split('/').includes(TEST_FIXTURE_DIR) || isTestFixtureName(path.basename(rel))
}

/** 测试运行时夹具应落到的绝对根目录。 */
export function testFixtureAbsDir(): string {
  return path.join(process.cwd(), 'public', TEST_FIXTURE_DIR)
}

/** 把相对路径安全地拼到夹具根目录内，拒绝 `..` / 绝对路径逃逸。
 *  测试写夹具文件统一走这里，避免把路径拼接误报成真实路径穿越。 */
export function testFixturePath(...segments: string[]): string {
  const base = path.resolve(testFixtureAbsDir())
  const abs = path.resolve(base, ...segments)
  if (abs !== base && !abs.startsWith(base + path.sep)) {
    throw new Error('test fixture path escapes fixture dir: ' + segments.join('/'))
  }
  return abs
}
