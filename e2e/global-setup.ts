import type { FullConfig } from '@playwright/test'

// E2E 前置预热。
// 背景:webServer.url 只探测端口是否响应,不保证页面真的能渲染。生产构建下首次访问
// 还要现做页面数据与 next/image 优化,这笔开销若落在第一个用例头上,慢盘上足以把
// 30s 打穿(实测冷启动 page.goto 直接超时)。这里把成本挪到计时之外。
//
// 自己轮询等待而不假设 webServer 已就绪,是为了不依赖二者的执行顺序。
// 逐个串行请求而非并发:慢盘上并发只会让每个都变慢。

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3000'
const READY_TIMEOUT_MS = 120_000
const WARM_TIMEOUT_MS = 60_000

async function waitForServer(): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS
  let lastErr = 'unknown'
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/home`, { signal: AbortSignal.timeout(15_000) })
      if (res.ok) {
        await res.arrayBuffer()
        return
      }
      lastErr = `HTTP ${res.status}`
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e)
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`server not ready at ${BASE} after ${READY_TIMEOUT_MS}ms (last: ${lastErr})`)
}

async function warm(path: string, label: string): Promise<void> {
  const t0 = Date.now()
  const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(WARM_TIMEOUT_MS) })
  const body = await res.arrayBuffer()
  console.log(`  [warm] ${label.padEnd(9)} ${res.status}  ${(body.byteLength / 1024).toFixed(0)}KB  ${Date.now() - t0}ms`)
  if (!res.ok) throw new Error(`warm ${path} failed: HTTP ${res.status}`)
}

export default async function globalSetup(_config: FullConfig): Promise<void> {
  console.log('[warm] waiting for server...')
  await waitForServer()
  // 顺序有意义:/home 是用例起点,先热它;再热 /gallery(用例要断言照片卡可见)。
  await warm('/home', '/home')
  await warm('/gallery', '/gallery')
  console.log('[warm] done')
}
