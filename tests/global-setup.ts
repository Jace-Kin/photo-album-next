import { promises as fs } from 'fs'
import { TEST_FIXTURE_DIR } from '@/lib/test-fixtures'

// vitest 全局生命周期钩子：整轮测试开始前清空夹具目录，结束后无条件删除。
//
// 这是"测试数据不残留"的最后一道兜底 —— 即使某个测试文件写死了 public/photos
// 以外的路径、或测试中途崩溃，teardown 仍会跑完。
// 单个测试文件另有 afterAll 就地清理，两层互不依赖。
const FIXTURE_ROOT = `${process.cwd()}/public/${TEST_FIXTURE_DIR}`

export async function setup(): Promise<void> {
  await fs.rm(FIXTURE_ROOT, { recursive: true, force: true })
}

export async function teardown(): Promise<void> {
  try {
    await fs.rm(FIXTURE_ROOT, { recursive: true, force: true })
  } catch (e) {
    console.error('[test-fixtures] 夹具目录清理失败:', e)
    process.exitCode = 1
  }
}
