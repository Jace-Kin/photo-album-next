import { describe, it, expect } from 'vitest'
import { mergeServerFavorites } from '@/lib/hooks/useFavorites'
import { getRating } from '@/lib/performance/web-vitals'

// 收藏合并协议回归测试:锁定 useFavorites 的服务端/本地合并决策,
// 防止未来改动把"本地为准"语义改坏导致用户收藏在多设备间互相覆盖。
const song = (id: string) => ({ id, title: `t-${id}` }) as never

describe('useFavorites 服务端/本地合并协议', () => {
  it('本地为空 => 采纳服务端(新设备首次拉取)', () => {
    const r = mergeServerFavorites([song('a'), song('b')] as never[], [])
    expect(r.adopted.map((s: { id: string }) => s.id)).toEqual(['a', 'b'])
    expect(r.needsSyncToLocal).toBe(true)
    expect(r.needsSyncToServer).toBe(false)
  })

  it('两边都有 => 以本地为准并回写服务端', () => {
    const local = [song('local1')] as never[]
    const server = [song('server1'), song('server2')] as never[]
    const r = mergeServerFavorites(server, local)
    expect(r.adopted).toBe(local)
    expect(r.needsSyncToServer).toBe(true)
    expect(r.needsSyncToLocal).toBe(false)
  })

  it('服务端为空 => 不做任何同步(可能从未上转过)', () => {
    const local = [song('keep')] as never[]
    const r = mergeServerFavorites([], local)
    expect(r.adopted).toBe(local)
    expect(r.needsSyncToLocal).toBe(false)
    expect(r.needsSyncToServer).toBe(false)
  })

  it('服务端为非数组(脏数据) => 视同空,不动本地', () => {
    const local = [song('safe')] as never[]
    const r = mergeServerFavorites(undefined as never, local)
    expect(r.adopted).toBe(local)
    expect(r.needsSyncToLocal).toBe(false)
  })
})

// Web Vitals 阈值评级回归:报告出口(WebVitalsReporter)依赖 rating 决定打印级别,
// 阈值若被误改会导致生产告警噪音或性能劣化无感知。
describe('web-vitals 阈值评级', () => {
  it('LCP:好/需改进/差 三档边界', () => {
    expect(getRating('lcp', 1000)).toBe('good')
    expect(getRating('lcp', 3000)).toBe('needs-improvement')
    expect(getRating('lcp', 6000)).toBe('poor')
  })
  it('CLS:0.1 内为好', () => {
    expect(getRating('cls', 0.05)).toBe('good')
    expect(getRating('cls', 0.2)).toBe('needs-improvement')
    expect(getRating('cls', 0.5)).toBe('poor')
  })
})
