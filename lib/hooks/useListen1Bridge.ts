'use client'
/* eslint-disable react-hooks/refs */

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
  const iframeEl = useRef<HTMLIFrameElement | null>(null)
  const localMusicTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [ready, setReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentPlaying, setCurrentPlaying] = useState<Listen1Song | null>(null)
  const [progress, setProgress] = useState({ pos: 0, duration: 0 })
  const [volume, setVolumeState] = useState(80)
  const [loopMode, setLoopModeState] = useState(0)
  const [playlist, setPlaylist] = useState<Listen1Song[]>([])
  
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

  const syncFavoritesToServer = useCallback(async (favs: Listen1Song[]) => {
    try {
      await fetch('/api/music-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: FAVORITES_KEY, value: favs }),
      })
    } catch {
      // ignore
    }
  }, [])

  const loadFavoritesFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/music-data')
      if (res.ok) {
        const data = await res.json()
        const serverFavs = data[FAVORITES_KEY] as Listen1Song[] | undefined
        if (serverFavs && Array.isArray(serverFavs) && serverFavs.length > 0) {
          const local = localStorage.getItem(FAVORITES_KEY)
          const localFavs = local ? JSON.parse(local) : []
          if (localFavs.length === 0) {
            setFavorites(serverFavs)
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(serverFavs))
          } else {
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

  const LOCAL_MUSIC_KEY = 'lmplaylist_reserve'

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

  const syncLocalMusicToServer = useCallback(async () => {
    try {
      const data = readLocalMusicFromIframe()
      if (data == null) return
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

  const loadLocalMusicFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/music-data')
      if (!res.ok) return
      const data = await res.json()
      const serverData = data[LOCAL_MUSIC_KEY] as { tracks?: unknown[] } | null
      if (!serverData || !Array.isArray(serverData.tracks) || serverData.tracks.length === 0) return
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

  const nav: BridgeNav = {
    showPlaylist: (listId: string) => {
      // 通过 withScope 调用 $apply 触发 Angular 脏检查
      withScope('NavigationController', (scope) => {
        const fn = scope.showPlaylist as ((id: string, cache?: boolean) => void) | undefined
        fn?.call(scope, listId)
      })
      // 同时直接操作所有 NavigationController 实例的 $scope，确保调用执行
      try {
        const doc = getDoc()
        const angular = getAngular()
        if (!doc || !angular) return
        doc.querySelectorAll('[ng-controller="NavigationController"], [ng-controller^="NavigationController"]').forEach((el) => {
          try {
            const scope = angular.element(el).scope() as Record<string, unknown>
            if (!scope) return
            const fn = scope.showPlaylist as ((id: string, cache?: boolean) => void) | undefined
            if (fn) fn.call(scope, listId)
            try {
              ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
            } catch {
              // ignore
            }
          } catch {
            // ignore
          }
        })
      } catch {
        // ignore
      }
    },
    showTag: (tag: number, params?: unknown) => {
      withScope('NavigationController', (scope) => {
        const fn = scope.showTag as ((t: number, p?: unknown) => void) | undefined
        fn?.call(scope, tag, params)
      })
    },
    toggleNowPlaying: () => {
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.is_window_hidden = 0
        scope.window_type = 'track'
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
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.is_window_hidden = 1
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
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const el = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.current_tag = 2
        scope.is_window_hidden = 1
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
    },
    forward: () => {
      withScope('NavigationController', (scope) => {
        ;(scope.forwardWindow as (() => void) | undefined)?.call(scope)
      })
    },
    switchPlatform: (platform: string) => {
      const doc = getDoc()
      const angular = getAngular()
      if (!doc || !angular) return
      try {
        const navEl = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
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
    changeFilter: (filterId: string) => {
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
      withScope('InstantSearchController', (scope) => {
        scope.keywords = keyword
      })
      try {
        const doc = getDoc()
        const angular = getAngular()
        if (!doc || !angular) return
        const el = doc.querySelector('[ng-controller="InstantSearchController"]') || doc.querySelector('[ng-controller^="InstantSearchController"]')
        if (!el) return
        const scope = angular.element(el).scope() as Record<string, unknown>
        if (!scope) return
        scope.keywords = keyword
        try {
          ;(scope as unknown as { $apply: (fn?: () => void) => void }).$apply()
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    },
    [withScope, getDoc, getAngular],
  )

  const readWindow = useCallback((): WindowData => {
    const doc = getDoc()
    const angular = getAngular()
    if (!doc || !angular) return { songs: [], playlistTitle: '', coverImg: '', currentTag: 2, searchKeywords: '', gridResult: [] }
    try {
      const navEl = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
      const navScope = navEl ? angular.element(navEl).scope() : null
      const searchEl = doc.querySelector('[ng-controller="InstantSearchController"]') || doc.querySelector('[ng-controller^="InstantSearchController"]')
      const searchScope = searchEl ? angular.element(searchEl).scope() : null
      const playlistEls = doc.querySelectorAll('[ng-controller="PlayListController"]')
      let gridResult: { id?: string; cover_img_url?: string; title?: string }[] = []
      playlistEls.forEach((el) => {
        if (gridResult.length > 0) return
        const s = angular.element(el).scope()
        const r = s?.result as { id?: string; cover_img_url?: string; title?: string }[] | undefined
        if (Array.isArray(r) && r.length > 0) gridResult = r
      })
      const songs = (navScope?.songs as Listen1Song[] | undefined) || (searchScope?.result as Listen1Song[] | undefined) || []
      const getScopeValue = (scope: unknown, prop: string): string => {
        if (!scope || typeof scope !== 'object') return ''
        const rawValue = (scope as Record<string, unknown>)[prop]
        if (rawValue == null) return ''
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
      const processedGridResult = gridResult.map((item) => ({
        id: item.id,
        cover_img_url: getScopeValue(item, 'cover_img_url'),
        title: getScopeValue(item, 'title')
      }))
      return {
        songs: Array.isArray(songs) ? songs : [],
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
      let transIdx = 0
      const merged = originals.map((orig) => {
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

  const onIframeLoad = useCallback(() => {
    const doc = getDoc()
    const win = getWin()
    if (!doc || !win) return

    const styleId = '__l1_hide_shell__'
    if (!doc.getElementById(styleId)) {
      const style = doc.createElement('style')
      style.id = styleId
      style.textContent = `.body,.wrap,.main,.sidebar,.content,.footer,.dialog,.shadow,.songdetail-wrapper{visibility:hidden!important;opacity:0!important;}body{background:transparent!important;}`
      doc.head.appendChild(style)
    }

    let tries = 0
    const maxTries = 40
    const tryInit = () => {
      tries++
      const w = getWin()
      if (!w) return
      const p = w.l1Player
      const hasListener = typeof w.addPlayerListener === 'function'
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
        loadFavoritesFromServer()
        loadLocalMusicFromServer()
        const localMusicTimer = setInterval(() => {
          syncLocalMusicToServer()
        }, 3000)
        localMusicTimerRef.current = localMusicTimer
        return
      }
      if (tries < maxTries) setTimeout(tryInit, 200)
    }
    tryInit()
  }, [getDoc, getWin, loadFavoritesFromServer, loadLocalMusicFromServer, syncLocalMusicToServer])

  const attachIframe = useCallback((el: HTMLIFrameElement | null) => {
    iframeEl.current = el
  }, [])

  const resetNav = useCallback(() => {
    const doc = getDoc()
    const angular = getAngular()
    if (!doc || !angular) return
    try {
      const el = doc.querySelector('[ng-controller="NavigationController"]') || doc.querySelector('[ng-controller^="NavigationController"]')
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
    favorites,
    isFavorite,
    toggleFavorite,
    removeFavorite,
  }
}