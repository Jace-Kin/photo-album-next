import { describe, it, expect, vi } from 'vitest'
import {
  broadcastNav,
  callNavOnAllScopes,
  clampSeekRatio,
  clampVolume,
  mapPlayerEvent,
  readBridgeLyrics,
  runWithScope,
  type AngularLite,
  type AngularScopeLike,
  type DocLite,
} from '@/lib/hooks/listen1-protocol'

// Listen1 iframe 调用协议回归测试。
// 该协议是全项目修复次数最多的模块(桌面/移动双 NavigationController 实例、
// $apply 失败降级 $evalAsync、延迟脏检查),这些行为由本文件锁定。

interface FakeEnv {
  doc: DocLite
  angular: AngularLite
  scopes: AngularScopeLike[]
}

/** 构造假 iframe 环境:n 个 NavigationController 实例,每个 scope 可自定义方法 */
function makeEnv(navScopes: AngularScopeLike[]): FakeEnv & { els: unknown[] } {
  const els = navScopes.map((_, i) => ({ __el: i }))
  const byEl = new Map<unknown, AngularScopeLike>()
  els.forEach((el, i) => byEl.set(el, navScopes[i]))
  const doc: DocLite = {
    querySelector: () => els[0] ?? null,
    querySelectorAll: () => els,
  }
  const angular: AngularLite = {
    element: (el: unknown) => ({ scope: () => byEl.get(el) ?? null }),
  }
  return { doc, angular, scopes: navScopes, els }
}

describe('播放参数钳制', () => {
  it('seek 比例钳制到 [0,1]', () => {
    expect(clampSeekRatio(-0.5)).toBe(0)
    expect(clampSeekRatio(0.42)).toBe(0.42)
    expect(clampSeekRatio(1.7)).toBe(1)
  })
  it('音量钳制到 [0,100]', () => {
    expect(clampVolume(-10)).toBe(0)
    expect(clampVolume(66)).toBe(66)
    expect(clampVolume(120)).toBe(100)
  })
})

describe('runWithScope 脏检查降级协议', () => {
  it('$apply 正常时包裹执行并返回结果', () => {
    const { doc, angular } = makeEnv([{ $apply: (fn?: () => void) => fn?.() }])
    const result = runWithScope(doc, angular, 'NavigationController', (s) => {
      s.__touched = true
      return 'ok'
    })
    expect(result).toBe('ok')
  })

  it('$apply 抛错($digest 进行中)时降级 $evalAsync', () => {
    let evalAsyncRan = false
    const { doc, angular } = makeEnv([
      {
        $apply: () => {
          throw new Error('$digest already in progress')
        },
        $evalAsync: (fn: () => void) => {
          evalAsyncRan = true
          fn()
        },
      },
    ])
    const result = runWithScope(doc, angular, 'NavigationController', (s) => {
      s.__touched = true
      return 42
    })
    expect(evalAsyncRan).toBe(true)
    expect(result).toBe(42)
  })

  it('$apply 与 $evalAsync 均缺失时不抛错,返回 undefined', () => {
    const { doc, angular } = makeEnv([{}])
    expect(runWithScope(doc, angular, 'NavigationController', () => 'x')).toBeUndefined()
  })

  it('控制器元素不存在返回 undefined', () => {
    const doc: DocLite = { querySelector: () => null, querySelectorAll: () => [] }
    const angular: AngularLite = { element: () => ({ scope: () => null }) }
    expect(runWithScope(doc, angular, 'NavigationController', () => 'x')).toBeUndefined()
  })
})

describe('NavigationController 多实例广播协议', () => {
  it('showPlaylist 在桌面+移动两个实例上都以列表 id 调用', async () => {
    const calls: string[] = []
    const desktop = { showPlaylist: (id: string) => calls.push('desktop:' + id) }
    const mobile = { showPlaylist: (id: string) => calls.push('mobile:' + id) }
    const { doc, angular } = makeEnv([desktop, mobile])

    callNavOnAllScopes(doc, angular, 'showPlaylist', 'list123')
    await vi.waitFor(() => {}) // 让延迟 $apply 的 setTimeout(0) 执行

    expect(calls).toEqual(['desktop:list123', 'mobile:list123'])
  })

  it('调用后每个实例都会被延迟 $apply 触发脏检查', async () => {
    const apply = vi.fn()
    const { doc, angular } = makeEnv([{ showPlaylist: () => {}, $apply: apply }])
    callNavOnAllScopes(doc, angular, 'showPlaylist', 'id')
    expect(apply).not.toHaveBeenCalled() // 是延迟触发,不是同步
    await vi.waitFor(() => expect(apply).toHaveBeenCalled())
  })

  it('单实例缺方法时安全跳过,不中断其他实例', async () => {
    const calls: string[] = []
    const broken = {}
    const healthy = { showTag: (t: number) => calls.push('tag' + t) }
    const { doc, angular } = makeEnv([broken, healthy])
    expect(() => callNavOnAllScopes(doc, angular, 'showTag', 3)).not.toThrow()
    await vi.waitFor(() => {})
    expect(calls).toEqual(['tag3'])
  })

  it('scope 为 null 的元素被跳过', () => {
    const doc: DocLite = { querySelector: () => null, querySelectorAll: () => [{}] }
    const angular: AngularLite = { element: () => ({ scope: () => null }) }
    expect(() => broadcastNav(doc, angular, () => {})).not.toThrow()
  })

  it('doc.querySelectorAll 自身抛错被吞掉(querySelector 前缀回退场景)', () => {
    const doc: DocLite = {
      querySelector: () => null,
      querySelectorAll: () => {
        throw new Error('boom')
      },
    }
    const angular: AngularLite = { element: () => ({ scope: () => ({}) }) }
    expect(() => broadcastNav(doc, angular, () => {})).not.toThrow()
  })
})

describe('readBridgeLyrics 歌词读取与翻译合并', () => {
  const mk = (scope: unknown) => {
    const doc: DocLite = { querySelector: () => ({}), querySelectorAll: () => [] }
    const angular: AngularLite = { element: () => ({ scope: () => scope as AngularScopeLike }) }
    return { doc, angular }
  }

  it('原文与翻译按时间合并(|Δt|<0.5s)', () => {
    const { doc, angular } = mk({
      lyricLineNumber: 1,
      lyricArray: [
        { seconds: 1000, content: '第一句', translationFlag: false },
        { seconds: 1200, content: 'First line', translationFlag: true },
        { seconds: 3000, content: '第二句', translationFlag: false },
        { seconds: 3100, content: 'Second line', translationFlag: true },
      ],
    })
    const r = readBridgeLyrics(doc, angular)
    expect(r.lineNumber).toBe(1)
    expect(r.lines).toEqual([
      { time: 1, text: '第一句', tr: 'First line' },
      { time: 3, text: '第二句', tr: 'Second line' },
    ])
  })

  it('无 lyricArray / 异常时返回空值不抛错', () => {
    expect(readBridgeLyrics(...Object.values(mk({})) as [DocLite, AngularLite])).toEqual({ lines: [], lineNumber: -1 })
    const broken: DocLite = { querySelector: () => null, querySelectorAll: () => [] }
    expect(readBridgeLyrics(broken, { element: () => ({ scope: () => null }) })).toEqual({ lines: [], lineNumber: -1 })
  })

  it('翻译时间差超阈值不误配', () => {
    const { doc, angular } = mk({
      lyricArray: [
        { seconds: 0, content: 'A', translationFlag: false },
        { seconds: 3000, content: 'far', translationFlag: true },
      ],
    })
    expect(readBridgeLyrics(doc, angular).lines[0].tr).toBeUndefined()
  })
})

describe('mapPlayerEvent 事件映射', () => {
  it('FRAME_UPDATE 映射进度与播放态', () => {
    expect(mapPlayerEvent({ type: 'BG_PLAYER:FRAME_UPDATE', data: { pos: 5, duration: 10, playing: true } })).toEqual({
      progress: { pos: 5, duration: 10 },
      isPlaying: true,
    })
  })
  it('LOAD:有 id 才置 currentPlaying', () => {
    expect(mapPlayerEvent({ type: 'BG_PLAYER:LOAD', data: { currentPlaying: { id: 'x', title: 't' } } })).toEqual({
      currentPlaying: { id: 'x', title: 't' },
    })
    expect(mapPlayerEvent({ type: 'BG_PLAYER:LOAD', data: { currentPlaying: {} } })).toEqual({ currentPlaying: null })
  })
  it('PLAYLIST/VOLUME/PLAY_STATE 与未识别类型', () => {
    expect(mapPlayerEvent({ type: 'BG_PLAYER:PLAYLIST', data: { playlist: [{ id: 'a' }] } })).toEqual({ playlist: [{ id: 'a' }] })
    expect(mapPlayerEvent({ type: 'BG_PLAYER:VOLUME', data: { volume: 60 } })).toEqual({ volume: 60 })
    expect(mapPlayerEvent({ type: 'BG_PLAYER:PLAY_STATE', data: { isPlaying: false } })).toEqual({ isPlaying: false })
    expect(mapPlayerEvent({ type: 'WHATEVER' })).toBeNull()
  })
})
