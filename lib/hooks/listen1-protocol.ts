// Listen1 iframe 调用协议(从 useListen1Bridge 抽出的纯逻辑层):
// 以依赖注入方式接收 iframe 的 doc/angular,不持有 React 状态,可被单元测试直接驱动。
// 协议要点(历史踩坑沉淀,改动前先看 tests/listen1-protocol.test.ts 锁定的行为):
// - NavigationController 在桌面/移动两布局分支各有一个实例,导航调用必须遍历所有实例;
// - scope 方法调用后需延迟 $apply 触发脏检查;$apply 失败($digest 进行中)时降级 $evalAsync;
// - 部分操作(back/toggleNowPlaying)绕过脏检查直接改 scope 属性,由 ContentView 轮询兜底。
// - readBridgeWindow:从 scope 读取当前视图数据(歌单/搜索/网格),ContentView 每 600ms 轮询。
import type { Listen1Song, LyricData, WindowData } from './useListen1Bridge'

export interface AngularScopeLike {
  [key: string]: unknown
  $apply?: (fn?: () => void) => void
  $evalAsync?: (fn: () => void) => void
}
export interface AngularLite {
  element: (el: unknown) => { scope: () => AngularScopeLike | null | undefined }
}

export interface DocLite {
  querySelector: (selector: string) => unknown | null
  querySelectorAll: (selector: string) => ArrayLike<unknown>
}

const NAV_SELECTOR = '[ng-controller="NavigationController"]'

/** seek 比例钳制到 [0,1];音量钳制到 [0,100]。 */
export function clampSeekRatio(ratio: number): number {
  return Math.max(0, Math.min(1, ratio))
}

export function clampVolume(vol: number): number {
  return Math.max(0, Math.min(100, vol))
}

/**
 * 安全调 scope 方法:取 ng-controller 元素 scope,先 $apply 包裹执行,
 * $apply 抛错($digest 进行中)则降级 $evalAsync。返回 fn 的结果;任何一步失败返回 undefined。
 */
export function runWithScope<T>(
  doc: DocLite,
  angular: AngularLite,
  controllerAttr: string,
  fn: (scope: AngularScopeLike) => T,
): T | undefined {
  try {
    const el =
      doc.querySelector(`[ng-controller="${controllerAttr}"]`) ||
      doc.querySelector(`[ng-controller^="${controllerAttr}"]`)
    if (!el) return undefined
    const scope = angular.element(el).scope()
    if (!scope) return undefined
    let result: T | undefined
    try {
      scope.$apply?.(() => {
        result = fn(scope)
      })
    } catch {
      // $apply 失败时用 $evalAsync 兜底
      scope.$evalAsync?.(() => {
        result = fn(scope)
      })
    }
    return result
  } catch {
    return undefined
  }
}

/**
 * 遍历所有 NavigationController 实例执行 invoke,并对每个实例延迟触发 $apply。
 * 单实例缺方法/缺 scope 均安全跳过,不中断其他实例。
 */
export function broadcastNav(
  doc: DocLite,
  angular: AngularLite,
  invoke: (scope: AngularScopeLike) => void,
): void {
  try {
    Array.from(doc.querySelectorAll(NAV_SELECTOR)).forEach((el) => {
      const scope = angular.element(el).scope()
      if (!scope) return
      invoke(scope)
      setTimeout(() => {
        try {
          scope.$apply?.()
        } catch {
          // ignore
        }
      }, 0)
    })
  } catch {
    // ignore
  }
}

/** 在所有 NavigationController 实例上按名调用方法(存在才调),随后各自 $apply。 */
export function callNavOnAllScopes(
  doc: DocLite,
  angular: AngularLite,
  method: string,
  ...args: unknown[]
): void {
  broadcastNav(doc, angular, (scope) => {
    const fn = scope[method] as ((...a: unknown[]) => void) | undefined
    if (typeof fn === 'function') fn.call(scope, ...args)
  })
}

/** AngularJS scope 数组属性提取:兼容 $$value_ 包装与类数组(数字索引)存储。 */
function extractScopeArray<T>(scope: unknown, prop: string): T[] | undefined {
  if (!scope || typeof scope !== 'object') return undefined
  const raw = (scope as Record<string, unknown>)[prop]
  if (!raw) return undefined
  if ((raw as { $$value_?: unknown }).$$value_ !== undefined) return (raw as { $$value_: T[] }).$$value_
  const numKeys = Object.keys(raw).filter((k) => /^\d+$/.test(k))
  if (numKeys.length > 0) {
    return numKeys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).map((k) => (raw as Record<string, T>)[k])
  }
  if (Array.isArray(raw)) return raw as T[]
  return undefined
}

/** scope 标量取值:兼容 $$value_ 包装(AngularJS 实际存值处)。 */
function getScopeValue(scope: unknown, prop: string): string {
  if (!scope || typeof scope !== 'object') return ''
  const raw = (scope as Record<string, unknown>)[prop]
  if (raw == null) return ''
  const wrapped = (raw as { $$value_?: unknown }).$$value_
  return String(wrapped !== undefined ? wrapped : raw)
}

const EMPTY_WINDOW: WindowData = { songs: [], playlistTitle: '', coverImg: '', currentTag: 2, searchKeywords: '', gridResult: [] }

/**
 * 读取 iframe 内当前视图数据(歌单/搜索/网格)。
 * ContentView 每 600ms 轮询本函数对比渲染;纯读取无副作用,可单测。
 */
export function readBridgeWindow(doc: DocLite, angular: AngularLite): WindowData {
  try {
    // NavigationController 多实例(桌面/移动分支):优先选有 songs/playlist_title
    // 的详情视图,否则选 current_tag 非空的实例(搜索/首页视图)
    let navScope: AngularScopeLike | null = null
    Array.from(doc.querySelectorAll('[ng-controller="NavigationController"]')).forEach((el) => {
      if (navScope) return
      const s = angular.element(el).scope() as AngularScopeLike | null
      if (!s) return
      if ((Array.isArray(s.songs) && s.songs.length > 0) || s.playlist_title) navScope = s
      else if (s.current_tag != null) navScope = s
    })

    let searchScope: AngularScopeLike | null = null
    Array.from(doc.querySelectorAll('[ng-controller="InstantSearchController"]')).forEach((el) => {
      if (searchScope) return
      const s = angular.element(el).scope() as AngularScopeLike | null
      if (s && ((Array.isArray(s.result) && s.result.length > 0) || s.keywords)) searchScope = s
    })

    let gridResult: Array<{ id?: string; cover_img_url?: string; title?: string }> = []
    Array.from(doc.querySelectorAll('[ng-controller="PlayListController"]')).forEach((el) => {
      if (gridResult.length > 0) return
      const s = angular.element(el).scope() as AngularScopeLike | undefined
      const r = s?.result as Array<{ id?: string; cover_img_url?: string; title?: string }> | undefined
      if (Array.isArray(r) && r.length > 0) gridResult = r
    })

    const navSongs = extractScopeArray<Listen1Song>(navScope, 'songs') || []
    const searchSongs = extractScopeArray<Listen1Song>(searchScope, 'result') || []
    // 仅搜索视图(current_tag===3)用搜索结果;切平台/排行榜后必须忽略残留搜索结果,
    // 否则 Songs 恒非空导致视图永远停留在搜索结果页
    const isSearchView = parseInt(getScopeValue(navScope, 'current_tag'), 10) === 3
    const songs = isSearchView ? (searchSongs.length > 0 ? searchSongs : navSongs) : navSongs
    const currentTag = getScopeValue(navScope, 'current_tag')
    return {
      songs,
      playlistTitle: getScopeValue(navScope, 'playlist_title'),
      coverImg: getScopeValue(navScope, 'cover_img_url'),
      currentTag: parseInt(currentTag, 10) || 2,
      searchKeywords: getScopeValue(searchScope, 'keywords'),
      gridResult: gridResult.map((item) => ({
        id: item.id,
        cover_img_url: getScopeValue(item, 'cover_img_url'),
        title: getScopeValue(item, 'title'),
      })),
    }
  } catch {
    return { ...EMPTY_WINDOW }
  }
}

// ---------- 歌词读取(从 useListen1Bridge.readLyrics 抽出,纯逻辑可单测) ----------

/**
 * 读取 iframe 内当前歌词,原文与翻译按时间合并。
 * Angular 的 lyricArray 把原文(translationFlag=false)与翻译(true)混在一起,
 * 这里拆出后按 |Δt|<0.5s 配对,输出 { time, text, tr }。
 */
export function readBridgeLyrics(doc: DocLite, angular: AngularLite): LyricData {
  const EMPTY: LyricData = { lines: [], lineNumber: -1 }
  try {
    const el = doc.querySelector('[ng-controller^="PlayController"]')
    const scope = el ? (angular.element(el).scope() as Record<string, unknown> | null) : null
    const rawArray = scope?.lyricArray as Array<{ seconds: number; content: string; translationFlag: boolean }> | undefined
    const line = scope?.lyricLineNumber as number | undefined
    if (!Array.isArray(rawArray)) return EMPTY

    const originals: Array<{ time: number; text: string; tr?: string }> = []
    const translations: Array<{ time: number; text: string }> = []
    for (const item of rawArray) {
      const entry = { time: item.seconds / 1000, text: item.content }
      if (item.translationFlag) translations.push(entry)
      else originals.push(entry)
    }
    let transIdx = 0
    const merged = originals.map((orig) => {
      while (transIdx < translations.length && translations[transIdx].time < orig.time) transIdx++
      if (transIdx < translations.length && Math.abs(translations[transIdx].time - orig.time) < 0.5) {
        return { ...orig, tr: translations[transIdx].text }
      }
      return orig
    })
    return { lines: merged, lineNumber: typeof line === 'number' ? line : -1 }
  } catch {
    return EMPTY
  }
}

// ---------- 播放器事件映射(从 useListen1Bridge 订阅回调抽出,纯函数可单测) ----------

export interface PlayerEventMsg {
  type: string
  data?: Record<string, unknown>
}

/** 事件消息 → 需要更新的状态补丁;未识别的类型返回 null。 */
export function mapPlayerEvent(msg: PlayerEventMsg): {
  progress?: { pos: number; duration: number }
  isPlaying?: boolean
  currentPlaying?: Listen1Song | null
  playlist?: Listen1Song[]
  volume?: number
} | null {
  const d = msg.data || {}
  switch (msg.type) {
    case 'BG_PLAYER:FRAME_UPDATE': {
      const x = d as { pos?: number; duration?: number; playing?: boolean }
      return {
        progress: { pos: x.pos ?? 0, duration: x.duration ?? 0 },
        ...(typeof x.playing === 'boolean' ? { isPlaying: x.playing } : {}),
      }
    }
    case 'BG_PLAYER:LOAD': {
      const cp = (d.currentPlaying || {}) as Listen1Song
      return { currentPlaying: cp.id ? cp : null }
    }
    case 'BG_PLAYER:PLAYLIST': {
      const pl = (d.playlist || []) as Listen1Song[]
      return { playlist: Array.isArray(pl) ? pl : [] }
    }
    case 'BG_PLAYER:PLAY_STATE': {
      const x = d as { isPlaying?: boolean }
      return typeof x.isPlaying === 'boolean' ? { isPlaying: x.isPlaying } : null
    }
    case 'BG_PLAYER:VOLUME': {
      const x = d as { volume?: number }
      return typeof x.volume === 'number' ? { volume: x.volume } : null
    }
    default:
      return null
  }
}
