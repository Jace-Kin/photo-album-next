import type { FullConfig } from '@playwright/test'

// E2E 前置预热。
// 背景:webServer.url 只探测端口是否响应,不保证页面真的能渲染。生产构建下首次访问
// 还要现做页面数据与 next/image 优化,这笔开销若落在第一个用例头上,慢盘上足以把
// 30s 打穿(实测冷启动 page.goto 直接超时)。这里把成本挪到计时之外。
//
// 自己轮询等待而不假设 webServer 已就绪,是为了不依赖二者的执行顺序。
// 逐个串行请求而非并发:慢盘上并发只会让每个都变慢。

const DEFAULT_BASE = 'http://localhost:3000'
const READY_TIMEOUT_MS = 120_000
const WARM_TIMEOUT_MS = 60_000
/** 回环主机白名单:预热只允许打回环,杜绝"从开发机向第三方发请求" */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

/**
 * 解析预热基址,并强制落在本机回环地址。
 *
 * 为什么加这层校验:E2E_BASE_URL 是纯运维参数,却直接拼进 fetch 的 URL。
 * 一旦被误设(复制粘贴、看错变量名),预热就变成从开发机向外部发请求 ——
 * 而 waitForServer 会对同一个 URL 每秒重试、最长 120 秒,足以把别人的服务
 * 刷挂。扫描器把这里报成 SSRF 是夸大了(该文件不进 Next.js 产物、任何 web
 * 路径都够不到它),但钉死主机名成本极低,没理由留着这个口子。
 *
 * 确实需要指向别处时,请直接改本文件的默认值 —— 那是有意的、可 review 的动作,
 * 而不是靠一个谁都能设的环境变量。
 */
export function resolveBase(env: string | undefined = process.env.E2E_BASE_URL): string {
  const raw = (env || DEFAULT_BASE).trim()
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`E2E_BASE_URL 不是合法 URL:${JSON.stringify(raw)}(预期形如 ${DEFAULT_BASE})`)
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`E2E_BASE_URL 只接受 http/https,收到 ${url.protocol}`)
  }
  // WHATWG URL 的 hostname 对 IPv6 不带方括号;[::1] 形式一并兜住
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (!LOOPBACK_HOSTS.has(host.toLowerCase())) {
    throw new Error(
      `E2E_BASE_URL 必须指向本机回环地址,收到 "${host}"。` +
        `预热会向该主机串行请求并在最长 ${READY_TIMEOUT_MS / 1000}s 内反复重试,` +
        `误设成第三方地址等于用开发机反复打别人的服务。` +
        `若确实需要指向别处,请改 e2e/global-setup.ts 的 DEFAULT_BASE,而不是设环境变量。`,
    )
  }
  return raw.replace(/\/+$/, '') // 去掉尾部斜杠,避免拼出 `//home`
}

// 模块加载即校验:配错了就在 globalSetup 跑起来之前直接失败,而不是
// 先对着错误主机轮询两分钟再报"server not ready"。
const BASE = resolveBase()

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
