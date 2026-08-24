'use client'
// react-hooks/refs:本 hook 内部用 useRef 持有 iframe 元素(onLoad 时 ref.current 已就绪),
// 不在渲染期访问 .current,仅在事件回调/effect/定时器内访问。规则误报,文件级降级。
/* eslint-disable react-hooks/refs */

// Listen1 iframe 桥接:把 iframe 内的 AngularJS Listen1 降级为"无头播放引擎"。
// 控制:转发 window.l1Player(togglePlayPause/next/prev/seek/setVolume/setLoopMode)。
// 导航:取 NavigationController/InstantSearchController scope 调 showPlaylist/showTag/
//   toggleNowPlaying/openUrl,搜索设 searchScope.keywords + $apply。
// 状态:订阅 win.addPlayerListener('front', cb) 的 FRAME_UPDATE/LOAD/PLAYLIST/PLAY_STATE
//   事件流,转成 React state,免轮询。
// 主题:依赖 listen1.html 既有 500ms 轮询把父窗口 .dark 同步到 iframe,React 侧不参与。
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Listen1Song {
  id: string
  title: string
  artist: string
  album?: string
  img_url: string
  source?: string
  source_url?: string
  url?: string
  bitrate?: string
  platform?: string
  disabled?: boolean
}

interface BridgePlayerControl {
  play: () => void
  pause: () => void
  togglePlayPause: () => void
  next: () => void
  prev: () => void
  seek: (ratio: number) => void
  setVolume: (vol: number) => void
  setLoopMode: (mode: 'all' | 'one' | 'shuffle') => void
  playById: (id: string) => void
  addAndPlay: (song: Listen1Song) => void
  playAll: (songs: Listen1Song[]) => void
  clearPlaylist: () => void
}

interface BridgeNav {
  showPlaylist: (listId: string) => void
  showTag: (tag: number, params?: unknown) => void
  toggleNowPlaying: () => void
  closeNowPlaying: () => void
  openUrl: (url: string) => void
  back: () => void
  forward: () => void
  switchPlatform: (platform: string) => void
  changeFilter: (filterId: string) => void
  /** 仅设置 PlayListController 的 tab 属性，不触发 changeTab（避免加载歌单数据） */
  setPlatformTab: (platform: string) => void
}

export interface WindowData {
  songs: Listen1Song[]
  playlistTitle: string
  coverImg: string
  currentTag: number
  searchKeywords: string
  gridResult: { id?: string; cover_img_url?: string; title?: string }[]
}

export interface LyricData {
  lines: { time: number; text: string; tr?: string }[]
  lineNumber: number
}

export interface Listen1Bridge {
  ready: boolean
  attachIframe: (el: HTMLIFrameElement | null) => void
  onIframeLoad: () => void
  isPlaying: boolean
  currentPlaying: Listen1Song | null
  progress: { pos: number; duration: number }
  volume: number
  loopMode: number
  playlist: Listen1Song[]
  playerControl: BridgePlayerControl
  nav: BridgeNav
  search: (keyword: string) => void
  readWindow: () => WindowData
  readLyrics: () => LyricData
  resetNav: () => void
  // 收藏功能
  favorites: Listen1Song[]
  isFavorite: (id: string) => boolean
  toggleFavorite: (song: Listen1Song) => void
  removeFavorite: (id: string) => void
}

// 标签:2=首页推荐,3=搜索,4=设置,5=打开URL,6=平台用户歌单
export const TAG_HOME = 2
export const TAG_SEARCH = 3

type L1Player = {
  togglePlayPause: () => void
  play: () => void
  pause: () => void
  next: () => void
  prev: () => void
  seek: (r: number) => void
  setVolume: (v: number) => void
  setLoopMode: (m: string | number) => void
  playById: (id: string) => void
  addTrack: (s: Listen1Song) => void
  setNewPlaylist: (s: Listen1Song[]) => void
  clearPlaylist: () => void
  status: {
    volume?: number
    loop_mode?: number
    playing?: { pos?: number; duration?: number; playing?: boolean; id?: string }
    playlist?: Listen1Song[]
  }
}

type AngularLike = {
  element: (el: Element) => { scope: () => (Record<string, unknown> & { $apply: (fn?: () => void) => void }) | null }
}

type IframeWindow = Window & {
  angular?: AngularLike
  l1Player?: L1Player
  addPlayerListener?: (mode: string, cb: (msg: { type: string; data: Record<string, unknown> }) => void) => void
}

export function useListen1Bridge(): Listen1Bridge {
  // 用 useRef 持有 iframe:DOM 挂载时 React 同步设 ref.current(先于 onLoad 事件),
  // 避免 onLoad 触发时 useState 的 state 更新尚未提交导致 getDoc/getWin 返回 null。
  const iframeEl = useRef<HTMLIFrameElement | null>(null)
  const localMusicTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [ready, setReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentPlaying, setCurrentPlaying] = useState<Listen1Song | null>(null)
  const [progress, setProgress] = useState({ pos: 0, duration: 0 })
  const [volume, setVolumeState] = useState(80)
  const [loopMode, setLoopModeState] = useState(0)
  const [playlist, setPlaylist] = useState<Listen1Song[]>([])
  
  // ---------- 收藏功能(持久化到 localStorage + 服务端文件) ----------
  const FAVORITES_KEY = 'music_player_favorites'
  const [favorites, setFavorites] = useState<Listen1Song[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const stored = localStorage.getItem(FAVORITES_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })

  // 同步收藏数据到服务端文件(确保重启服务器后数据不丢失)
  const syncFavoritesToServer = useCallback(async (favs: Listen1Song[]) => {
    try {
      await fetch('/api/music-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: FAVORITES_KEY, value: favs }),
      })
    } catch {
      // ignore - 服务端同步失败不影响本地使用
    }
  }, [])

  // 启动时从服务端加载收藏数据
  const loadFavoritesFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/music-data')
      if (res.ok) {
        const data = await res.json()
        const serverFavs = data[FAVORITES_KEY] as Listen1Song[] | undefined
        if (serverFavs && Array.isArray(serverFavs) && serverFavs.length > 0) {
          // 如果服务端有数据且本地没有，使用服务端数据
          const local = localStorage.getItem(FAVORITES_KEY)
          const localFavs = local ? JSON.parse(local) : []
          if (localFavs.length === 0) {
            setFavorites(serverFavs)
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(serverFavs))
          } else {
            // 合并本地和服务端数据，以本地为准并同步到服务端
            await syncFavoritesToServer(localFavs)
          }
        }
      }
    } catch {
      // ignore
    }
  }, [syncFavoritesToServer])

  const saveFavorites = useCallback((favs: Listen1Song[]) => {
    setFavorites(favs)
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs))
    } catch {
      // ignore
    }
    // 异步同步到服务端
    syncFavoritesToServer(favs)
  }, [syncFavoritesToServer])

  const isFavorite = useCallback((id: string): boolean => {
    return favorites.some((s) => s.id === id)
  }, [favorites])

  const toggleFavorite = useCallback((song: Listen1Song) => {
    if (!song.id) return
    if (favorites.some((s) => s.id === song.id)) {
      saveFavorites(favorites.filter((s) => s.id !== song.id))
    } else {
      saveFavorites([...favorites, { ...song, addedAt: Date.now() } as Listen1Song & { addedAt: number }])
    }
  }, [favorites, saveFavorites])

  const removeFavorite = useCallback((id: string) => {
    saveFavorites(favorites.filter((s) => s.id !== id))
  }, [favorites, saveFavorites])

  const getWin = useCallback((): IframeWindow | null => {
    return (iframeEl.current?.contentWindow as IframeWindow | null) ?? null
  }, [])

  const getDoc = useCallback(() => iframeEl.current?.contentDocument ?? null, [])

  // ---------- 本地音乐数据(持久化到 iframe localStorage + 服务端文件) ----------
  const LOCAL_MUSIC_KEY = 'lmplaylist_reserve'

  // 读取 iframe localStorage 中的本地音乐数据
  const readLocalMusicFromIframe = useCallback((): unknown | null => {
    try {
      const doc = getDoc()
      if (!doc) return null
      const win = doc.defaultView
      if (!win) return null
      const raw = win.localStorage.getItem(LOCAL_MUSIC_KEY)
      if (!raw) return null
      return JSON.parse(raw)
    } catch {
      return null
    }
  }, [getDoc])

  // 写入本地音乐数据到 iframe localStorage
  const writeLocalMusicToIframe = useCallback((data: unknown): void => {
    try {
      const doc = getDoc()
      if (!doc) return
      const win = doc.defaultView
      if (!win) return
      win.localStorage.setItem(LOCAL_MUSIC_KEY, JSON.stringify(data))
    } catch {
      // ignore
    }
  }, [getDoc])

  // 同步本地音乐数据到服务端(定期调用)
  const syncLocalMusicToServer = useCallback(async () => {
    try {
      const data = readLocalMusicFromIframe()
      if (data == null) return
      // 仅同步有实质数据的本地音乐，避免把空默认值覆盖服务端
      const objData = data as { tracks?: unknown[] }
      const hasTracks = Array.isArray(objData?.tracks) && objData.tracks.length > 0
      if (!hasTracks) return
      await fetch('/api/music-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: LOCAL_MUSIC_KEY, value: data }),
      })
    } catch {
      // ignore
    }
  }, [readLocalMusicFromIframe])

  // 启动时从服务端恢复本地音乐数据
  const loadLocalMusicFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/music-data')
      if (!res.ok) return
      const data = await res.json()
      const serverData = data[LOCAL_MUSIC_KEY] as { tracks?: unknown[] } | null
      if (!serverData || !Array.isArray(serverData.tracks) || serverData.tracks.length === 0) return
      // 如果 iframe 本地没有数据，从服务端恢复
      const localData = readLocalMusicFromIframe()
      const localHasTracks = localData != null && Array.isArray((localData as { tracks?: unknown[] })?.tracks) 
        ? (localData as { tracks: unknown[] }).tracks.length > 0 
        : false
      if (!localHasTracks) {
        writeLocalMusicToIframe(serverData)
      }
    } catch {
      // ignore
    }
  }, [readLocalMusicFromIframe, writeLocalMusicToIframe])

  const getPlayer = useCallback((): L1Player | undefined => getWin()?.l1Player, [getWin])

  const getAngular = useCallback((): AngularLike | null => getWin()?.angular ?? null, [getWin])

  // 安全调 scope 方法:取 ng-controller 元素 scope，先尝试 $apply，失败则 $evalAsync
  const withScope = useCallback(
    <T,>(controllerAttr: string, fn: (scope: Record<string, unknown>) => T): T | undefined => {
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return undefined
      try {
        const el = doc.querySelector(`[ng-controller="${controllerAttr}"]`) || doc.querySelector(`[ng-controller^="${controllerAttr}"]`)
        if (!el) return undefined
        const scope = angular.element(el).scope()
        if (!scope) return undefined
        let result: T | undefined
        try {
          ;(scope as unknown as { $apply: (fn: () => void) => void }).$apply(() => {
            result = fn(scope as Record<string, unknown>)
          })
        } catch {
          // $apply 失败时用 $evalAsync 兜底
          ;(scope as unknown as { $evalAsync: (fn: () => void) => void }).$evalAsync(() => {
            result = fn(scope as Record<string, unknown>)
          })
        }
        return result
      } catch {
        return undefined
      }
    },
    [getDoc, getAngular],
  )

  // ---------- 播放控制 ----------
  const playerControl: BridgePlayerControl = {
    play: () => getPlayer()?.play(),
    pause: () => getPlayer()?.pause(),
    togglePlayPause: () => getPlayer()?.togglePlayPause(),
    next: () => getPlayer()?.next(),
    prev: () => getPlayer()?.prev(),
    seek: (ratio: number) => getPlayer()?.seek(Math.max(0, Math.min(1, ratio))),
    setVolume: (vol: number) => {
      getPlayer()?.setVolume(Math.max(0, Math.min(100, vol)))
      setVolumeState(vol)
    },
    setLoopMode: (mode: 'all' | 'one' | 'shuffle') => {
      getPlayer()?.setLoopMode(mode)
      setLoopModeState(mode === 'all' ? 0 : mode === 'shuffle' ? 1 : 2)
    },
    playById: (id: string) => getPlayer()?.playById(id),
    addAndPlay: (song: Listen1Song) => {
      getPlayer()?.addTrack(song)
      if (song.id) getPlayer()?.playById(song.id)
    },
    playAll: (songs: Listen1Song[]) => {
      getPlayer()?.setNewPlaylist(songs)
      getPlayer()?.play()
    },
    clearPlaylist: () => getPlayer()?.clearPlaylist(),
  }

  // ---------- 导航 ----------
  const nav: BridgeNav = {
    showPlaylist: (listId: string) => {
      // 遍历所有 NavigationController 实例(桌面/移动两分支)
      try {
        const doc = getDoc()
        const angular = getAngular()
        if (!doc || !angular) return
        let $timeout: any = null
        try {
          const ngApp = doc.querySelector('[ng-app]') || doc.documentElement
          const $injector = (angular.element(ngApp) as any).injector()
          $timeout = $injector ? $injector.get('$timeout') : null
        } catch { /* ignore */ }
        doc.querySelectorAll('[ng-controller="NavigationController"]').forEach((el) => {
          const scope = angular.element(el).scope() as Record<string, unknown>
          if (!scope) return
          const fn = scope.showPlaylist as ((id: string, cache?: boolean) => void) | undefined
          if (fn) fn.call(scope, listId)
          try {
            ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
          } catch {
            if ($timeout) $timeout(() => {}, 0)
          }
        })
      } catch {
        // ignore
      }
    },
    showTag: (tag: number, params?: unknown) => {
      // 遍历所有 NavigationController 实例(桌面/移动两分支)
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      let $timeout: any = null
      try {
        const ngApp = doc.querySelector('[ng-app]') || doc.documentElement
        const $injector = (angular.element(ngApp) as any).injector()
        $timeout = $injector ? $injector.get('$timeout') : null
      } catch { /* ignore */ }
      try {
        doc.querySelectorAll('[ng-controller="NavigationController"]').forEach((el) => {
          const scope = angular.element(el).scope() as Record<string, unknown>
          if (!scope) return
          const fn = scope.showTag as ((t: number, p?: unknown) => void) | undefined
          if (fn) fn.call(scope, tag, params)
          try {
            ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
          } catch {
            if ($timeout) $timeout(() => {}, 0)
          }
        })
      } catch {
        // ignore
      }
    },
    toggleNowPlaying: () => {
      // 直接操作 $scope，不依赖 Angular 脏检查
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.is_window_hidden = 0
        scope.window_type = 'track'
        // 尝试触发 Angular 脏检查（不保证成功）
        try {
          ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    },
    closeNowPlaying: () => {
      // 关闭 NowPlaying 窗口，仅隐藏窗口，不清空导航栈
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.is_window_hidden = 1
        // 尝试触发 Angular 脏检查
        try {
          ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
        } catch {
          // ignore - ContentView 轮询会兜底
        }
      } catch {
        // ignore
      }
    },
    openUrl: (url: string) => {
      withScope('NavigationController', (scope) => {
        ;(scope.openUrl as ((u: string) => void) | undefined)?.call(scope, url)
      })
    },
    back: () => {
      // 直接操作 $scope 属性，不依赖 Angular 脏检查($apply/$evalAsync 可能在 $digest 中断后失效)。
      // ContentView 每 600ms 轮询 readWindow() 检测变化，无需 Angular 视图更新。
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        // 重置所有导航状态，回到首页
        scope.current_tag = 2
        scope.is_window_hidden = 1
        scope.songs = []
        scope.playlist_title = ''
        scope.cover_img_url = ''
        scope.window_url_stack = []
        scope.window_poped_url_stack = []
        // 尝试触发 Angular 脏检查（不保证成功，但 ContentView 轮询会兜底）
        try {
          ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    },
    forward: () => {
      withScope('NavigationController', (scope) => {
        ;(scope.forwardWindow as (() => void) | undefined)?.call(scope)
      })
    },
    switchPlatform: (platform: string) => {
      // 直接操作 NavigationController scope 切换到首页
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const navEl = doc.querySelector('[ng-controller="NavigationController"]')
        if (navEl) {
          const navScope = angular.element(navEl).scope() as Record<string, unknown>
          if (navScope) {
            navScope.current_tag = 2
            navScope.is_window_hidden = 1
            navScope.songs = []
            navScope.playlist_title = ''
            navScope.cover_img_url = ''
            navScope.window_url_stack = []
            navScope.window_poped_url_stack = []
            try {
              ;(navScope as unknown as { $apply: (fn?: () => void) => void }).$apply()
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore
      }
      // 延迟到下一 tick 调 changeTab:确保 showTag 的 current_tag/is_window_hidden
      // 同步赋值已被 Angular 评估。对全部 PlayListController 实例(桌面/移动两分支)都切。
      // 直接调用 changeTab，不通过 $apply/$evalAsync，ContentView 轮询会检测变化。
      setTimeout(() => {
        const doc2 = getDoc()
        const angular2 = getAngular()
        if (!doc2 || !angular2) return
        try {
          doc2.querySelectorAll('[ng-controller="PlayListController"]').forEach((el) => {
            const scope = angular2.element(el).scope() as Record<string, unknown>
            if (!scope) return
            const fn = scope.changeTab as ((name: string) => void) | undefined
            if (fn) fn.call(scope, platform)
            // 触发 Angular 脏检查确保 PlayListController 模板重新渲染
            try {
              ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
            } catch {
              // ignore
            }
          })
        } catch {
          // ignore
        }
      }, 50)
    },
    /** 仅设置 PlayListController 的 tab 属性，不触发 changeTab（避免加载歌单数据） */
    setPlatformTab: (platform: string) => {
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        doc.querySelectorAll('[ng-controller="PlayListController"]').forEach((el) => {
          const scope = angular.element(el).scope() as Record<string, unknown>
          if (!scope) return
          scope.tab = platform
          try {
            ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
          } catch {
            // ignore
          }
        })
      } catch {
        // ignore
      }
    },
    changeFilter: (filterId: string) => {
      // 调用 PlayListController.changeFilter 加载指定分类资源（如 toplist 排行榜）
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        doc.querySelectorAll('[ng-controller="PlayListController"]').forEach((el) => {
          const scope = angular.element(el).scope() as Record<string, unknown>
          if (!scope) return
          const fn = scope.changeFilter as ((id: string) => void) | undefined
          if (fn) fn.call(scope, filterId)
          try {
            ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
          } catch {
            // ignore
          }
        })
      } catch {
        // ignore
      }
    },
  }

  const search = useCallback(
    (keyword: string) => {
      // 遍历所有 InstantSearchController 实例(桌面/移动两分支)，都设置 keywords
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        // 获取 AngularJS $timeout 服务，用于 $apply 失败时触发脏检查
        let $timeout: any = null
        try {
          const ngApp = doc.querySelector('[ng-app]') || doc.documentElement
          const $injector = (angular.element(ngApp) as any).injector()
          $timeout = $injector ? $injector.get('$timeout') : null
        } catch {
          // injector 不可用时忽略
        }
        doc.querySelectorAll('[ng-controller="InstantSearchController"]').forEach((el) => {
          const scope = angular.element(el).scope() as Record<string, unknown>
          if (!scope) return
          scope.keywords = keyword
          try {
            ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
          } catch {
            // $apply 失败时用 $timeout 触发脏检查（$timeout 总是会触发 $digest）
            if ($timeout) {
              $timeout(() => { scope.keywords = keyword }, 0)
            }
          }
        })
      } catch {
        // ignore
      }
    },
    [getDoc, getAngular],
  )

  // ---------- 读取 scope 数据(供 ContentView/NowPlaying 在 effect 内调用) ----------
  const readWindow = useCallback((): WindowData => {
    const doc = getDoc()
    const angular = getAngular()
    if (!doc || !angular) return { songs: [], playlistTitle: '', coverImg: '', currentTag: 2, searchKeywords: '', gridResult: [] }
    try {
      // NavigationController 有多个实例(桌面/移动两布局分支)，遍历找到有数据的那个
      const navEls = doc.querySelectorAll('[ng-controller="NavigationController"]')
      let navScope: any = null
      navEls.forEach((el) => {
        if (navScope) return
        const s = angular.element(el).scope()
        if (!s) return
        // 优先选有 songs/playlist_title 的实例（详情视图），
        // 否则选 current_tag 非空的实例（搜索/首页等视图）
        if (Array.isArray(s.songs) && s.songs.length > 0 || s.playlist_title) {
          navScope = s
        } else if (s.current_tag != null) {
          navScope = s
        }
      })
      // InstantSearchController 有多个实例(桌面/移动两布局分支)，遍历找到有数据的那个
      const searchEls = doc.querySelectorAll('[ng-controller="InstantSearchController"]')
      let searchScope: any = null
      searchEls.forEach((el) => {
        if (searchScope) return
        const s = angular.element(el).scope()
        if (s && (Array.isArray(s.result) && s.result.length > 0 || s.keywords)) {
          searchScope = s
        }
      })
      // PlayListController 有多个实例(桌面/移动两布局分支),取当前有数据的那个。
      // querySelector 只返回第一个,可能不是用户可见分支,故遍历全部取非空 result。
      const playlistEls = doc.querySelectorAll('[ng-controller="PlayListController"]')
      let gridResult: { id?: string; cover_img_url?: string; title?: string }[] = []
      playlistEls.forEach((el) => {
        if (gridResult.length > 0) return
        const s = angular.element(el).scope() as Record<string, unknown> | undefined
        const r = s?.result as { id?: string; cover_img_url?: string; title?: string }[] | undefined
        if (Array.isArray(r) && r.length > 0) gridResult = r
      })
      // 提取 AngularJS scope 中的数组属性(如 songs)，可能是索引属性存储而非真数组
      const extractScopeArray = <T,>(scope: any, prop: string): T[] | undefined => {
        if (!scope || typeof scope !== 'object') return undefined
        const raw = scope[prop]
        if (!raw) return undefined
        // 1. 如果有 $$value_ 属性，优先使用
        if (raw.$$value_ !== undefined) return raw.$$value_ as T[]
        // 2. 如果是类数组对象(有数字索引键)，转为数组
        const keys = Object.keys(raw)
        const numKeys = keys.filter(k => /^\d+$/.test(k))
        if (numKeys.length > 0) {
          return numKeys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).map(k => raw[k]) as T[]
        }
        // 3. 已经是数组
        if (Array.isArray(raw)) return raw as T[]
        return undefined
      }
      const rawSongs = extractScopeArray<Listen1Song>(navScope, 'songs') ||
                       extractScopeArray<Listen1Song>(searchScope, 'result') ||
                       []
      const songs = Array.isArray(rawSongs) ? rawSongs : []
      // 直接访问 $$value_ 属性，这是 AngularJS 存储实际值的地方
      const getScopeValue = (scope: unknown, prop: string): string => {
        if (!scope || typeof scope !== 'object') return ''
        const rawValue = (scope as Record<string, unknown>)[prop]
        if (rawValue == null) return ''
        // 如果是对象，尝试访问 $$value_ 属性
        const obj = rawValue as unknown as { $$value_: unknown }
        if (obj && obj.$$value_ !== undefined) {
          return String(obj.$$value_)
        }
        return String(rawValue)
      }
      const playlistTitle = getScopeValue(navScope, 'playlist_title')
      const coverImg = getScopeValue(navScope, 'cover_img_url')
      const currentTag = getScopeValue(navScope, 'current_tag')
      const searchKeywords = getScopeValue(searchScope, 'keywords')
      // gridResult 中的对象可能包含模板字符串，直接访问 $$value_
      const processedGridResult = gridResult.map((item) => ({
        id: item.id,
        cover_img_url: getScopeValue(item, 'cover_img_url'),
        title: getScopeValue(item, 'title')
      }))
      return {
        songs,
        playlistTitle,
        coverImg,
        currentTag: parseInt(currentTag, 10) || 2,
        searchKeywords,
        gridResult: processedGridResult,
      }
    } catch {
      return { songs: [], playlistTitle: '', coverImg: '', currentTag: 2, searchKeywords: '', gridResult: [] }
    }
  }, [getDoc, getAngular])

  const readLyrics = useCallback((): LyricData => {
    const doc = getDoc()
    const angular = getAngular()
    if (!doc || !angular) return { lines: [], lineNumber: -1 }
    try {
      const el = doc.querySelector('[ng-controller^="PlayController"]')
      const scope = el ? angular.element(el).scope() : null
      const rawArray = scope?.lyricArray as { seconds: number; content: string; translationFlag: boolean; lineNumber: number }[] | undefined
      const line = scope?.lyricLineNumber as number | undefined
      if (!Array.isArray(rawArray)) return { lines: [], lineNumber: -1 }

      // Angular 的 lyricArray 包含原文和翻译行混合在一起。
      // translationFlag=false 为原文, translationFlag=true 为翻译。
      // 合并翻译到对应的原文行,输出 { time: 秒, text: 内容, tr: 翻译 }。
      const originals: { time: number; text: string; tr?: string }[] = []
      const translations: { time: number; text: string }[] = []
      rawArray.forEach((item) => {
        const entry = { time: item.seconds / 1000, text: item.content }
        if (item.translationFlag) {
          translations.push(entry)
        } else {
          originals.push(entry)
        }
      })

      // 将翻译合并到对应的原文行
      let transIdx = 0
      const merged = originals.map((orig) => {
        // 找到时间匹配或最接近的翻译
        while (transIdx < translations.length && translations[transIdx].time < orig.time) {
          transIdx++
        }
        if (transIdx < translations.length && Math.abs(translations[transIdx].time - orig.time) < 0.5) {
          return { ...orig, tr: translations[transIdx].text }
        }
        return orig
      })

      return { lines: merged, lineNumber: typeof line === 'number' ? line : -1 }
    } catch {
      return { lines: [], lineNumber: -1 }
    }
  }, [getDoc, getAngular])

  // ---------- iframe 加载后:注入隐藏样式 + 订阅事件 ----------
  // onLoad 触发时 iframe HTML 已加载,但 AngularJS bootstrap 和 l1Player 初始化可能
  // 尚未完成(子脚本异步执行)。故:注入隐藏样式立即做;player listener 注册
  // 需等 angular+l1Player+addPlayerListener 就绪,用轮询重试。
  const onIframeLoad = useCallback(() => {
    const doc = getDoc()
    const win = getWin()
    if (!doc || !win) return

    // 注入隐藏样式:立即执行,不依赖 Angular。
    const styleId = '__l1_hide_shell__'
    if (!doc.getElementById(styleId)) {
      const style = doc.createElement('style')
      style.id = styleId
      style.textContent = `.body,.wrap,.main,.sidebar,.content,.footer,.dialog,.shadow,.songdetail-wrapper{visibility:hidden!important;opacity:0!important;}body{background:transparent!important;}`
      doc.head.appendChild(style)
    }

    let tries = 0
    const maxTries = 40 // 最多重试 40 次 × 200ms = 8s
    const tryInit = () => {
      tries++
      const w = getWin()
      if (!w) return
      const p = w.l1Player
      const hasListener = typeof w.addPlayerListener === 'function'
      // 等 l1Player 和 addPlayerListener 都就绪
      if (p?.status && hasListener) {
        setVolumeState(p.status.volume ?? 80)
        setLoopModeState(p.status.loop_mode ?? 0)
        if (p.status.playlist) setPlaylist(p.status.playlist)
        w.addPlayerListener!('front', (msg) => {
          const t = msg.type
          const d = msg.data || {}
          if (t === 'BG_PLAYER:FRAME_UPDATE') {
            const data = d as { pos?: number; duration?: number; playing?: boolean }
            setProgress({ pos: data.pos ?? 0, duration: data.duration ?? 0 })
            if (typeof data.playing === 'boolean') setIsPlaying(data.playing)
          } else if (t === 'BG_PLAYER:LOAD') {
            const cp = (d.currentPlaying || {}) as Listen1Song
            setCurrentPlaying(cp.id ? cp : null)
          } else if (t === 'BG_PLAYER:PLAYLIST') {
            const pl = (d.playlist || []) as Listen1Song[]
            setPlaylist(Array.isArray(pl) ? pl : [])
          } else if (t === 'BG_PLAYER:PLAY_STATE') {
            const data = d as { isPlaying?: boolean }
            if (typeof data.isPlaying === 'boolean') setIsPlaying(data.isPlaying)
          } else if (t === 'BG_PLAYER:VOLUME') {
            const data = d as { volume?: number }
            if (typeof data.volume === 'number') setVolumeState(data.volume)
          }
        })
        setReady(true)
        // 从服务端加载收藏数据(确保跨端口重启后数据不丢失)
        loadFavoritesFromServer()
        // 从服务端恢复本地音乐数据 + 定期同步
        loadLocalMusicFromServer()
        const localMusicTimer = setInterval(() => {
          syncLocalMusicToServer()
        }, 3000) // 每 3 秒同步一次本地音乐数据到服务端
        // 组件卸载时清理定时器(用 ref 保存引用,避免闭包问题)
        localMusicTimerRef.current = localMusicTimer
        return
      }
      if (tries < maxTries) setTimeout(tryInit, 200)
    }
    tryInit()
  }, [getDoc, getWin, loadFavoritesFromServer, loadLocalMusicFromServer, syncLocalMusicToServer])

  // ref 回调:DOM 挂载时同步设 ref.current(先于 onLoad 事件),供内部 getWin/getDoc 使用。
  const attachIframe = useCallback((el: HTMLIFrameElement | null) => {
    iframeEl.current = el
  }, [])

  // 在 NowPlaying 关闭时重置导航状态，直接操作 $scope 确保状态回到首页
  const resetNav = useCallback(() => {
    const doc = getDoc()
    const angular = getAngular()
    if (!doc || !angular) return
    try {
      const el = doc.querySelector('[ng-controller="NavigationController"]')
      if (!el) return
      const scope = angular.element(el).scope() as Record<string, unknown>
      if (!scope) return
      scope.is_window_hidden = 1
      scope.window_type = 'list'
      scope.songs = []
      scope.playlist_title = ''
      scope.cover_img_url = ''
      scope.window_url_stack = []
      scope.window_poped_url_stack = []
      try {
        ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
      } catch {
        // ignore
      }
    } catch {
      // ignore
    }
  }, [getDoc, getAngular])

  // 组件卸载时清理本地音乐同步定时器
  useEffect(() => {
    return () => {
      if (localMusicTimerRef.current) {
        clearInterval(localMusicTimerRef.current)
        localMusicTimerRef.current = null
      }
    }
  }, [])

  return {
    ready,
    attachIframe,
    onIframeLoad,
    isPlaying,
    currentPlaying,
    progress,
    volume,
    loopMode,
    playlist,
    playerControl,
    nav,
    search,
    readWindow,
    readLyrics,
    resetNav,
    // 收藏功能
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
  }
}
