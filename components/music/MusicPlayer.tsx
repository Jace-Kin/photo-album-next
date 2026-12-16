'use client'
// react-hooks/refs:本组件把 bridge(含 attachIframe 回调)传给 iframe 的 ref 和子组件,
// 子组件仅在 effect 内通过 bridge.readWindow/readLyrics 间接访问 iframe,不在渲染期访问 ref。
// React Compiler 的 react-hooks/refs 规则对此模式误报,文件级降为 warn。
/* eslint-disable react-hooks/refs */

import { useState, useEffect, useRef, useCallback } from 'react'
import { Rnd } from 'react-rnd'
import { Music, X, Minus, Square } from 'lucide-react'
import { useListen1Bridge, TAG_HOME, TAG_SEARCH } from '@/lib/hooks/useListen1Bridge'
import { useMediaQuery, useWindowSize } from '@/lib/hooks'
import { Sidebar, MobileTabBar } from './Sidebar'

// 支持排行榜榜单的平台的加载顺序
const TOPLIST_PLATFORMS = ['netease', 'qq', 'migu']
import { PlayerBar } from './PlayerBar'
import { PlaylistPanel } from './PlaylistPanel'
import { ContentView } from './ContentView'
import {NowPlaying } from './NowPlaying'

// GitHub Pages 静态 demo 运行在 /photo-album-next/ 子路径；主站为空字符串。
const ASSET_BASE = process.env.NEXT_PUBLIC_DEMO_BASE_PATH || ''

interface MusicPlayerProps {
  onClose: () => void
}

const MIN_W = 560
const MIN_H = 460

function initialGeom() {
  if (typeof window === 'undefined') return { width: 960, height: 640, x: 0, y: 0 }
  const width = Math.min(960, window.innerWidth - 32)
  const height = Math.min(640, window.innerHeight - 80)
  return {
    width,
    height,
    x: Math.round((window.innerWidth - width) / 2),
    y: Math.round((window.innerHeight - height) / 2),
  }
}

export default function MusicPlayer({ onClose }: MusicPlayerProps) {
  const bridge = useListen1Bridge()
  const [isMinimized, setIsMinimized] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false)
  const [showFavorites, setShowFavorites] = useState(false)
  const [resourceView, setResourceView] = useState<'toplists' | null>(null)
  const [activeTag, setActiveTag] = useState(TAG_HOME)
  const [activePlatform, setActivePlatform] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(false)
  const [size, setSize] = useState(() => ({ width: initialGeom().width, height: initialGeom().height }))
  const [pos, setPos] = useState(() => ({ x: initialGeom().x, y: initialGeom().y }))
  const prevGeom = useRef<{ width: number; height: number; x: number; y: number } | null>(null)
  // 设备判定收敛到 useMediaQuery(边界 768 保持不变:桌面窗口 minWidth=560,640-767 走全屏更从容)
  const isDesktopViewport = useMediaQuery('(min-width: 768px)')
  // 最大化尺寸的驱动源:窗口尺寸变化(含播放器打开期间 resize)经此同步
  const viewport = useWindowSize()
  // 所有平台排行榜合并数据
  const [topListData, setTopListData] = useState<{ id?: string; cover_img_url?: string; title?: string }[]>([])
  const [topListLoading, setTopListLoading] = useState(false)
  const topListLoadingRef = useRef(false)

  useEffect(() => {
    setIsMobile(!isDesktopViewport)
  }, [isDesktopViewport])

  // 打开音乐播放器时禁止背景页面滚动（非最小化状态）
  useEffect(() => {
    if (isMinimized) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = overflow }
  }, [isMinimized])

  const toggleMaximize = useCallback(() => {
    if (isMobile) return
    setIsMaximized((m) => {
      const next = !m
      if (next) prevGeom.current = { ...size, ...pos }
      else if (prevGeom.current) {
        setSize({ width: prevGeom.current.width, height: prevGeom.current.height })
        setPos({ x: prevGeom.current.x, y: prevGeom.current.y })
      }
      return next
    })
  }, [isMobile, size, pos])

  // 加载所有支持排行榜的平台的榜单，合并后显示
  // 注意：酷狗/酷我/B站/太合四个平台不支持排行榜过滤，只加载有排行榜支持的平台
  const loadAllPlatformTopLists = useCallback(() => {
    if (topListLoadingRef.current) return
    topListLoadingRef.current = true
    setTopListLoading(true)
    setTopListData([])
    const allResults: { id?: string; cover_img_url?: string; title?: string }[] = []
    let platformIndex = 0

    const loadNextPlatform = () => {
      if (platformIndex >= TOPLIST_PLATFORMS.length) {
        // 所有平台加载完毕，更新状态
        setTopListData(allResults)
        setTopListLoading(false)
        topListLoadingRef.current = false
        return
      }
      const platform = TOPLIST_PLATFORMS[platformIndex]
      platformIndex++
      // 直接设置平台 tab + 排行榜过滤，不经过 switchPlatform（避免 changeTab 异步加载歌单数据）
      bridge.nav.setPlatformTab(platform)
      bridge.nav.changeFilter('toplist')
      // 轮询等待排行榜数据加载（最多 50 次 × 200ms = 10 秒）
      let attempts = 0
      const poll = setInterval(() => {
        attempts++
        const data = bridge.readWindow()
        if (data.gridResult.length > 0 || attempts > 50) {
          clearInterval(poll)
          if (data.gridResult.length > 0) {
            allResults.push(...data.gridResult)
          }
          // 延迟后加载下一个平台
          setTimeout(loadNextPlatform, 200)
        }
      }, 200)
    }
    loadNextPlatform()
  }, [bridge])

  // 最小化为悬浮迷你条
  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-[calc(1.25rem+env(safe-area-inset-right))] z-50 flex items-center gap-2.5 pl-3.5 pr-5 py-2.5 rounded-full text-white shadow-2xl shadow-primary/40 transition-all duration-300 hover:scale-105 touch-manipulation group"
        style={{ background: 'linear-gradient(135deg, #c96f6c 0%, #a84b47 55%, #8a3835 100%)' }}
        title="展开播放器"
      >
        <span className="grid place-items-center w-6 h-6 rounded-full bg-white/25 transition-transform group-hover:rotate-12">
          <Music size={14} />
        </span>
        <span className="text-sm font-medium tracking-wide">
          {bridge.currentPlaying?.title ? bridge.currentPlaying.title.slice(0, 12) : '展开音乐'}
        </span>
      </button>
    )
  }

  // 顶栏:轻量工具条,品牌标识交给 Sidebar 的 Music 花体字
  const titleBar = (
    <div
      className={`flex items-center justify-end h-9 px-3 shrink-0 ${isMobile ? '' : 'cursor-move active:cursor-grabbing'}`}
      onDoubleClick={toggleMaximize}
    >
      {!bridge.ready && <span className="text-[10px] text-primary animate-pulse mr-auto pl-2">连接中…</span>}
      <div className="flex items-center gap-1.5">
        <button onClick={() => setIsMinimized(true)} className="grid place-items-center w-6 h-6 rounded-full text-gray-400 hover:bg-primary/15 hover:text-primary transition-colors" title="最小化">
          <Minus size={14} />
        </button>
        <button onClick={toggleMaximize} className="grid place-items-center w-6 h-6 rounded-full text-gray-400 hover:bg-primary/15 hover:text-primary transition-colors" title={isMaximized ? '还原' : '最大化'}>
          <Square size={11} />
        </button>
        <button onClick={onClose} className="grid place-items-center w-6 h-6 rounded-full text-gray-400 hover:bg-red-500 hover:text-white transition-colors" title="关闭">
          <X size={15} />
        </button>
      </div>
    </div>
  )

  // 主体:UI 覆盖层 + 隐藏 iframe(无头引擎)
  const body = (
    <div className="relative flex-1 min-h-0 flex flex-col">
      {/* 隐藏的 iframe:置底、不可见,作无头播放引擎。React 覆盖层接管全部视觉。 */}
      <iframe
        ref={bridge.attachIframe}
        src={`${ASSET_BASE}/listen1/listen1.html`}
        onLoad={bridge.onIframeLoad}
        title="Listen1 Engine"
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none -z-10"
        aria-hidden
      />

      {/* React 全新 UI */}
      <div className="relative z-10 flex-1 flex min-h-0" onWheel={(e) => e.stopPropagation()}>
        <Sidebar
          activeTag={activeTag}
          activePlatform={activePlatform}
          onTag={(t) => { setActiveTag(t); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showTag(t) }}
          onPlatform={(p) => { setActiveTag(2); setActivePlatform(p); setShowFavorites(false); setResourceView(null); bridge.nav.switchPlatform(p) }}
          onSearch={() => { setActiveTag(TAG_SEARCH); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showTag(TAG_SEARCH) }}
          onLocalMusic={() => { setActiveTag(2); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showPlaylist('lmplaylist_reserve') }}
          onNowPlaying={() => setNowPlayingOpen(true)}
          onFavorites={() => { setShowFavorites(true); setActiveTag(2); setActivePlatform(null); setResourceView(null) }}
          onBack={() => bridge.nav.back()}
          onForward={() => bridge.nav.forward()}
          onTopLists={() => { setResourceView('toplists'); setShowFavorites(false); setActiveTag(2); setActivePlatform(null); bridge.nav.showTag(TAG_HOME); loadAllPlatformTopLists() }}
        />
        <ContentView bridge={bridge} showFavorites={showFavorites} resourceView={resourceView} topListData={topListData} topListLoading={topListLoading} />
        <PlaylistPanel bridge={bridge} open={playlistOpen} onClose={() => setPlaylistOpen(false)} />
        {nowPlayingOpen && <NowPlaying bridge={bridge} onClose={() => { setNowPlayingOpen(false); bridge.nav.closeNowPlaying() }} />}
      </div>

      <PlayerBar
        bridge={bridge}
        onTogglePlaylist={() => setPlaylistOpen((o) => !o)}
        onOpenNowPlaying={() => setNowPlayingOpen(true)}
        playlistOpen={playlistOpen}
      />

      {/* 移动端底部导航:<414px 时侧边栏隐藏,平台/收藏/排行榜入口由 tab 栏接管 */}
      <MobileTabBar
        activeTag={activeTag}
        activePlatform={activePlatform}
        onTag={(t) => { setActiveTag(t); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showTag(t) }}
        onPlatform={(p) => { setActiveTag(2); setActivePlatform(p); setShowFavorites(false); setResourceView(null); bridge.nav.switchPlatform(p) }}
        onSearch={() => { setActiveTag(TAG_SEARCH); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showTag(TAG_SEARCH) }}
        onLocalMusic={() => { setActiveTag(2); setActivePlatform(null); setShowFavorites(false); setResourceView(null); bridge.nav.showPlaylist('lmplaylist_reserve') }}
        onNowPlaying={() => setNowPlayingOpen(true)}
        onFavorites={() => { setShowFavorites(true); setActiveTag(2); setActivePlatform(null); setResourceView(null) }}
        onTopLists={() => { setResourceView('toplists'); setShowFavorites(false); setActiveTag(2); setActivePlatform(null); bridge.nav.showTag(TAG_HOME); loadAllPlatformTopLists() }}
      />
    </div>
  )

  const windowChrome = (
    <div className="flex flex-col h-full overflow-hidden bg-white/85 dark:bg-gray-900/85 backdrop-blur-2xl rounded-2xl ring-1 ring-white/20 dark:ring-white/10 shadow-[0_24px_70px_-12px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.06)_inset]" onWheel={(e) => e.stopPropagation()}>
      {titleBar}
      {body}
    </div>
  )

  // 移动端:接近全屏(dvh 避开 iOS 地址栏;底部留 safe-area 给小横条)
  if (isMobile) {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onWheel={(e) => e.stopPropagation()}>
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
        <div className="relative w-full h-[92dvh] sm:h-[88dvh] sm:max-w-2xl pb-[env(safe-area-inset-bottom)]">{windowChrome}</div>
      </div>
    )
  }

  // 桌面端:可拖拽 + 可调整大小(最大化尺寸由 viewport 状态驱动,窗口 resize 时跟随)
  const maxW = Math.max(MIN_W, viewport.width)
  const maxH = Math.max(MIN_H, viewport.height - 8)
  const rndSize = isMaximized ? { width: maxW, height: maxH } : size
  const rndPos = isMaximized ? { x: 0, y: 0 } : pos

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onWheel={(e) => e.stopPropagation()}>
      <Rnd
        size={rndSize}
        position={rndPos}
        minWidth={MIN_W}
        minHeight={MIN_H}
        bounds="parent"
        dragHandleClassName="cursor-move"
        onDragStop={(_, d) => { if (!isMaximized) setPos({ x: d.x, y: d.y }) }}
        onResizeStop={(_e, _dir, ref, _delta, p) => {
          if (!isMaximized) {
            setSize({ width: parseInt(ref.style.width), height: parseInt(ref.style.height) })
            setPos({ x: p.x, y: p.y })
          }
        }}
        enableResizing={!isMaximized}
        disableDragging={isMaximized}
        className={`h-full ${isMaximized ? '' : 'rounded-2xl'}`}
      >
        {windowChrome}
      </Rnd>
    </div>
  )
}
