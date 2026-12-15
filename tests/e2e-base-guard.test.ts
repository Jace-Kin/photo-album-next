// @vitest-environment node
import { describe, it, expect, afterEach, vi } from 'vitest'
import { resolveBase } from '@/e2e/global-setup'

// E2E 预热基址的回环守卫。
//
// E2E_BASE_URL 直接拼进 fetch 的 URL,而 waitForServer 会对同一 URL 每秒重试、
// 最长 120 秒。一旦被误设成第三方主机,一次 `npx playwright test` 就会从开发机
// 向外反复打 120 秒。静态扫描把这处报成 SSRF 是夸大了(该文件不进 Next.js 产物、
// 任何 web 路径都够不到它),但既然加了守卫,就得有契约锁住它不被改回裸拼接。

describe('e2e 预热基址必须落在回环地址', () => {
  it('未设环境变量时用默认本机地址', () => {
    expect(resolveBase(undefined)).toBe('http://localhost:3000')
    expect(resolveBase('')).toBe('http://localhost:3000')
  })

  it('放行本机回环的各种写法', () => {
    expect(resolveBase('http://localhost:3000')).toBe('http://localhost:3000')
    expect(resolveBase('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000')
    expect(resolveBase('http://[::1]:3000')).toBe('http://[::1]:3000')
    expect(resolveBase('HTTP://LOCALHOST:3000')).toBe('HTTP://LOCALHOST:3000') // 主机名大小写不敏感
  })

  it('剥掉尾部斜杠,避免拼出 //home', () => {
    expect(resolveBase('http://localhost:3000/')).toBe('http://localhost:3000')
    expect(resolveBase('http://localhost:3000///')).toBe('http://localhost:3000')
  })

  it('拒绝第三方主机(误设 E2E_BASE_URL 的兜底)', () => {
    // 这些正是最容易被复制粘贴带进来的形态
    for (const bad of [
      'https://example.com',
      'http://192.168.1.10:3000',
      'http://10.0.0.5',
      'http://attacker.test',
      'http://localhost.evil.com',
      'http://localhost:3000@evil.com', // userinfo 伪装
    ]) {
      expect(() => resolveBase(bad), `应拒绝 ${bad}`).toThrow(/回环地址/)
    }
  })

  it('拒绝非 http(s) 协议', () => {
    expect(() => resolveBase('file:///C:/Windows')).toThrow(/http\/https/)
    expect(() => resolveBase('ftp://localhost:3000')).toThrow(/http\/https/)
  })

  it('拒绝非法 URL 并给出可操作的提示', () => {
    expect(() => resolveBase('不是地址')).toThrow(/不是合法 URL/)
  })

  it('报错信息点名具体主机,便于一眼定位', () => {
    expect(() => resolveBase('http://10.1.2.3:3000')).toThrow(/"10\.1\.2\.3"/)
  })
})

// resolveBase 是纯函数,但真正要保证的是"globalSetup 因此只会 fetch 回环地址"。
// 下面的用例直接跑默认导出并桩掉 fetch,断言实际发出的 URL ——
// 只测纯函数不足以证明接线没被改坏。
describe('globalSetup 实际接线', () => {
  const REAL_ENV = process.env.E2E_BASE_URL
  afterEach(() => {
    if (REAL_ENV === undefined) delete process.env.E2E_BASE_URL
    else process.env.E2E_BASE_URL = REAL_ENV
    vi.restoreAllMocks()
    vi.resetModules()
  })

  /** 用给定的 env 重新加载模块(模块加载时即解析并校验 BASE) */
  const loadWith = async (env?: string) => {
    vi.resetModules()
    if (env === undefined) delete process.env.E2E_BASE_URL
    else process.env.E2E_BASE_URL = env
    return import('@/e2e/global-setup')
  }

  const stubFetch = () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      urls.push(url)
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }
    })
    vi.spyOn(console, 'log').mockImplementation(() => {})
    return urls
  }

  it('默认配置下只请求本机 /home 与 /gallery', async () => {
    const urls = stubFetch()
    const mod = await loadWith(undefined)
    await mod.default({} as never)
    // waitForServer 先探一次 /home,随后 warm 再依次预热 /home 与 /gallery
    expect(urls).toEqual([
      'http://localhost:3000/home',
      'http://localhost:3000/home',
      'http://localhost:3000/gallery',
    ])
  })

  it('显式设成 127.0.0.1 也放行', async () => {
    const urls = stubFetch()
    const mod = await loadWith('http://127.0.0.1:3000/')
    await mod.default({} as never)
    expect(urls).toEqual([
      'http://127.0.0.1:3000/home',
      'http://127.0.0.1:3000/home',
      'http://127.0.0.1:3000/gallery',
    ])
  })

  it('误设成第三方主机时:一个 fetch 都不发,导入阶段就抛错', async () => {
    // 这道守卫的全部意义 —— 失败必须发生在任何出网请求之前。
    // BASE 是模块加载期常量,所以更早就该炸:连 globalSetup 都没被调用。
    const urls = stubFetch()
    await expect(loadWith('https://example.com')).rejects.toThrow(/回环地址/)
    expect(urls).toEqual([])
  })
})