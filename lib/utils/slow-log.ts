// 慢操作打点工具(2026-09-30):慢盘上冷启动首请求可达 20~60s,此前性能退化
// 只能靠人工 curl 测才发现。在真正的耗时路径(页面渲染/重型路由)手动包裹:
//   const slow = startSlow('GET /api/photos')
//   ...业务...
//   slow.done(200)
//
// 说明:Next 的 proxy/middleware 在 NextResponse.next() 处即返回,量不到下游
// 路由的真实耗时,因此打点必须放在路由/页面内部,而不是中间件。

const DEFAULT_SLOW_MS = Number(process.env.SLOW_REQUEST_MS || 3000)

export interface SlowTimer {
  done: (status?: number | string) => void
}

export function startSlow(label: string, thresholdMs = DEFAULT_SLOW_MS): SlowTimer {
  const t0 = Date.now()
  let logged = false
  return {
    done(status?: number | string) {
      if (logged) return
      const cost = Date.now() - t0
      if (cost >= thresholdMs) {
        logged = true
        console.warn(`[slow] ${label}${status !== undefined ? ` ${status}` : ''} ${cost}ms`)
      }
    },
  }
}