'use client'

import { useEffect, useRef, useState } from 'react'
import { Music2, Play, ImageOff, ChevronLeft, Heart, Trash2, Flame, Library, User } from 'lucide-react'
import type { Listen1Bridge, WindowData, Listen1Song } from '@/lib/hooks/useListen1Bridge'
import { proxyImg, PLATFORM_LABEL } from './utils'
import { SearchBar } from './SearchBar'

interface ContentViewProps {
  bridge: Listen1Bridge
  showFavorites?: boolean
  resourceView?: 'toplists' | 'albums' | 'artists' | null
  topListData?: { id?: string; cover_img_url?: string; title?: string }[]
  topListLoading?: boolean
}

const EMPTY: WindowData = { songs: [], playlistTitle: '', coverImg: '', currentTag: 2, searchKeywords: '', gridResult: [] }

export function ContentView({ bridge, showFavorites, resourceView, topListData, topListLoading }: ContentViewProps) {
  const [data, setData] = useState<WindowData>(EMPTY)
  const [showSearch, setShowSearch] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [viewKey, setViewKey] = useState(0) // 强制重新渲染的 key
  // 保存进入歌单/榜单详情前的内容区滚动位置，返回时恢复
  const savedScrollRef = useRef(0)
  // 用 ref 保存 playlistTitle，避免 checkBack 闭包捕获过期值
  const playlistTitleRef = useRef('')

  // 轮询读取 Listen1 scope 的当前窗口数据(600ms)。
  // Angular 数据变化后下次采样即反映。第一版用轮询,后续可改 $rootScope.$on 事件。
  useEffect(() => {
    const sample = () => setData(bridge.readWindow())
    const id = setInterval(sample, 600)
    return () => clearInterval(id)
  }, [bridge])

  // 同步 playlistTitle 到 ref，供 checkBack 使用
  useEffect(() => {
    playlistTitleRef.current = data.playlistTitle
  }, [data.playlistTitle])

  // 当 songs 从有到无（返回列表）时，恢复滚动位置
  const prevSongsLength = useRef(0)
  useEffect(() => {
    // 进入详情：保存滚动位置并置顶
    if (data.songs.length > 0 && prevSongsLength.current === 0) {
      if (scrollRef.current) {
        savedScrollRef.current = scrollRef.current.scrollTop
        scrollRef.current.scrollTop = 0
      }
    }
    // 返回列表：恢复之前保存的滚动位置
    if (data.songs.length === 0 && prevSongsLength.current > 0) {
      if (scrollRef.current && savedScrollRef.current > 0) {
        scrollRef.current.scrollTop = savedScrollRef.current
      }
    }
    prevSongsLength.current = data.songs.length
  }, [data.songs])

  // 监听 back 事件，强制重新读取数据 + 恢复滚动位置
  useEffect(() => {
    const checkBack = () => {
      const d = bridge.readWindow()
      // 如果 Angular scope 已被重置(playlistTitle 为空)，强制更新视图
      if (!d.playlistTitle && playlistTitleRef.current) {
        setData(d)
        // 返回榜单列表时恢复滚动位置
        if (scrollRef.current && savedScrollRef.current > 0) {
          scrollRef.current.scrollTop = savedScrollRef.current
        }
      }
    }
    const id = setInterval(checkBack, 200) // 更高频率检查返回状态
    return () => clearInterval(id)
  }, [bridge]) // 仅依赖 bridge，不依赖 data，避免闭包问题

  const gridResult = data.gridResult
  const isSearchView = data.currentTag === 3
  const hasGrid = gridResult && gridResult.length > 0 && data.songs.length === 0 && !data.playlistTitle

  return (
    <div className="relative flex-1 flex flex-col min-w-0">
      {/* 搜索栏:仅在搜索视图显示 */}
      {isSearchView && (
        <SearchBar onSearch={(kw) => { bridge.search(kw); setShowSearch(false) }} />
      )}
      {/* 顶部条:标题 + 搜索触发 */}
      <div className="flex items-center justify-between px-4 sm:px-6 h-14 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {data.playlistTitle && !showFavorites && (
            <button onClick={() => bridge.nav.back()} className="grid place-items-center w-8 h-8 rounded-full text-gray-500 hover:bg-primary/10 hover:text-primary transition-colors shrink-0">
              <ChevronLeft size={16} />
            </button>
          )}
          <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 truncate">
            {showFavorites ? '收藏歌曲' : isSearchView ? '搜索结果' : data.playlistTitle || '发现音乐'}
          </h2>
        </div>
        {!isSearchView && !showFavorites && (
          <button
            onClick={() => { bridge.nav.showTag(3); setShowSearch(true) }}
            className="grid place-items-center w-9 h-9 rounded-full text-gray-500 hover:bg-primary/10 hover:text-primary transition-colors"
            title="搜索"
          >
            <Music2 size={17} />
          </button>
        )}
      </div>

      {/* 内容滚动区 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 sm:px-5 pb-4">
        {showFavorites ? (
          <FavoritesView bridge={bridge} />
        ) : data.songs.length > 0 || data.playlistTitle ? (
          // 歌单/榜单详情优先显示：无论从资源视图(排行榜/专辑/歌手)还是网格进入，
          // 只要 Angular 侧加载了详情数据(songs/playlistTitle)，就渲染 SongList
          <SongList bridge={bridge} songs={data.songs} cover={data.coverImg} title={data.playlistTitle} />
        ) : resourceView === 'toplists' ? (
          topListData && topListData.length > 0 ? (
            <PlaylistGrid bridge={bridge} items={topListData} onBeforePlaylistClick={() => {
              if (scrollRef.current) {
                savedScrollRef.current = scrollRef.current.scrollTop
              }
            }} />
          ) : topListLoading ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
              <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
              <span className="text-sm">正在加载各平台排行榜…</span>
            </div>
          ) : (
            <ResourceView bridge={bridge} type="toplists" items={[]} />
          )
        ) : resourceView === 'albums' ? (
          <ResourceView bridge={bridge} type="albums" items={[]} />
        ) : resourceView === 'artists' ? (
          <ResourceView bridge={bridge} type="artists" items={[]} />
        ) : hasGrid ? (
          <PlaylistGrid bridge={bridge} items={gridResult} onBeforePlaylistClick={() => {
            // 在点击榜单图标时立即保存滚动位置，确保在 bridge.nav.showPlaylist 之前保存
            if (scrollRef.current) {
              savedScrollRef.current = scrollRef.current.scrollTop
            }
          }} />
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  )
}

// 资源视图（排行榜/专辑/歌手）
function ResourceView({ bridge, type, items }: { bridge: Listen1Bridge; type: 'toplists' | 'albums' | 'artists'; items: { id?: string; cover_img_url?: string; title?: string }[] }) {
  const { nav } = bridge
  const titles = { toplists: '排行榜', albums: '专辑', artists: '歌手' }
  const descriptions = {
    toplists: '各平台热门排行榜，点击进入查看榜单歌曲',
    albums: '各平台专辑资源，可通过搜索获取',
    artists: '各平台歌手资源，可通过搜索获取',
  }
  
  if (type === 'toplists' && items.length > 0) {
    return <PlaylistGrid bridge={bridge} items={items} />
  }
  
  return (
    <div className="pt-2">
      <div className="flex flex-col items-center justify-center h-40 text-gray-400 gap-2">
        {type === 'toplists' ? <Flame size={36} className="opacity-30" /> : type === 'albums' ? <Library size={36} className="opacity-30" /> : <User size={36} className="opacity-30" />}
        <span className="text-sm font-medium">{titles[type]}</span>
        <span className="text-xs opacity-60">{descriptions[type]}</span>
        {type === 'toplists' && (
          <button
            onClick={() => nav.changeFilter('toplist')}
            className="mt-2 px-4 py-1.5 rounded-full text-sm text-white shadow-md transition-transform hover:scale-105"
            style={{ background: 'linear-gradient(135deg,#f5b8b7,#c25b5a)' }}
          >
            加载排行榜
          </button>
        )}
      </div>
    </div>
  )
}

// 首页推荐歌单网格
function PlaylistGrid({ bridge, items, onBeforePlaylistClick }: { bridge: Listen1Bridge; items: { id?: string; cover_img_url?: string; title?: string }[]; onBeforePlaylistClick?: () => void }) {
  // 根据 id 前缀判断平台来源，返回平台中文名
  const getPlatformLabel = (id?: string): string | null => {
    if (!id) return null
    if (id.startsWith('ne')) return '网易云'
    if (id.startsWith('qq')) return 'QQ音乐'
    if (id.startsWith('mg')) return '咪咕'
    return null
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 pt-2">
      {items.map((pl, i) => {
        const platformLabel = getPlatformLabel(pl.id)
        return (
        <button
          key={pl.id || i}
          onClick={() => {
            // 在调用 bridge.nav.showPlaylist 之前保存滚动位置
            onBeforePlaylistClick?.()
            pl.id && bridge.nav.showPlaylist(pl.id)
          }}
          className="group flex flex-col gap-2 text-left"
        >
          <div className="relative aspect-square rounded-xl overflow-hidden shadow-md bg-primary/10">
            {pl.cover_img_url ? (
              <img src={proxyImg(pl.cover_img_url)} alt={pl.title || ''} loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
            ) : (
              <div className="w-full h-full grid place-items-center text-primary/30"><ImageOff size={24} /></div>
            )}
            {platformLabel && (
              <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-medium text-white bg-black/50 backdrop-blur-sm">
                {platformLabel}
              </div>
            )}
            <div className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="grid place-items-center w-10 h-10 rounded-full bg-white/90 text-primary">
                <Play size={18} className="fill-current ml-0.5" />
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-gray-700 dark:text-gray-200 line-clamp-2 leading-snug">
            {pl.title || '未命名歌单'}
          </span>
        </button>
        )
      })}
    </div>
  )
}

// 歌单详情/搜索结果的歌曲列表
function SongList({ bridge, songs, cover, title }: { bridge: Listen1Bridge; songs: Listen1Song[]; cover: string; title: string }) {
  return (
    <div className="pt-1">
      {cover && title && (
        <div className="flex items-end gap-4 mb-5 pb-4 border-b border-black/5 dark:border-white/5">
          <img src={proxyImg(cover)} alt={title} className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl shadow-lg object-cover" />
          <div className="min-w-0 pb-1">
            <div className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">歌单</div>
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">{title}</h3>
            <button
              onClick={() => songs.length > 0 && bridge.playerControl.playAll(songs)}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm text-white shadow-md transition-transform hover:scale-105"
              style={{ background: 'linear-gradient(135deg,#f5b8b7,#c25b5a)' }}
            >
              <Play size={14} className="fill-current" /> 播放全部
            </button>
          </div>
        </div>
      )}
      <div className="space-y-0.5">
        {songs.map((song, i) => {
          const platformLabel = song.source ? PLATFORM_LABEL[song.source] : null
          return (
            <button
              key={song.id || i}
              onClick={() => bridge.playerControl.addAndPlay(song)}
              className="group flex items-center gap-3 w-full px-2.5 py-2 rounded-lg hover:bg-primary/8 transition-colors text-left"
            >
              <span className="w-6 text-center text-xs tabular-nums text-gray-400 group-hover:hidden">{i + 1}</span>
              <span className="hidden group-hover:grid place-items-center w-6 text-primary"><Play size={13} className="fill-current" /></span>
              <div className="w-10 h-10 rounded overflow-hidden bg-primary/10 shrink-0">
                {song.img_url && <img src={proxyImg(song.img_url)} alt="" loading="lazy" className="w-full h-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{song.title}</div>
                <div className="text-xs text-gray-400 truncate flex items-center gap-1.5">
                  {song.artist || '—'}
                  {platformLabel && <span className="px-1 rounded bg-primary/10 text-primary text-[9px]">{platformLabel}</span>}
                </div>
              </div>
              {song.album && <span className="hidden sm:block text-xs text-gray-400 truncate max-w-[120px]">{song.album}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
      <Music2 size={40} className="opacity-20" />
      <span className="text-sm">从左侧选择或搜索开始</span>
    </div>
  )
}

// 收藏歌曲视图
function FavoritesView({ bridge }: { bridge: Listen1Bridge }) {
  const { favorites, isFavorite, toggleFavorite, removeFavorite, playerControl } = bridge

  if (favorites.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
        <Heart size={40} className="opacity-20" />
        <span className="text-sm">还没有收藏的歌曲</span>
        <span className="text-xs opacity-60">在播放时点击心形按钮收藏</span>
      </div>
    )
  }

  return (
    <div className="pt-1">
      <div className="flex items-center gap-4 mb-5 pb-4 border-b border-black/5 dark:border-white/5">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl shadow-lg bg-gradient-to-br from-pink-300 to-red-400 grid place-items-center">
          <Heart size={40} className="text-white" />
        </div>
        <div className="min-w-0 pb-1">
          <div className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">歌单</div>
          <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">收藏歌曲</h3>
          <div className="text-xs text-gray-500 mt-1">{favorites.length} 首</div>
          <button
            onClick={() => favorites.length > 0 && playerControl.playAll(favorites)}
            className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm text-white shadow-md transition-transform hover:scale-105"
            style={{ background: 'linear-gradient(135deg,#f5b8b7,#c25b5a)' }}
          >
            <Play size={14} className="fill-current" /> 播放全部
          </button>
        </div>
      </div>
      <div className="space-y-0.5">
        {favorites.map((song, i) => {
          const platformLabel = song.source ? PLATFORM_LABEL[song.source] : null
          return (
            <div key={song.id || i} className="group flex items-center gap-3 w-full px-2.5 py-2 rounded-lg hover:bg-primary/8 transition-colors">
              <button
                onClick={() => bridge.playerControl.addAndPlay(song)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
              >
                <span className="w-6 text-center text-xs tabular-nums text-gray-400 group-hover:hidden">{i + 1}</span>
                <span className="hidden group-hover:grid place-items-center w-6 text-primary"><Play size={13} className="fill-current" /></span>
                <div className="w-10 h-10 rounded overflow-hidden bg-primary/10 shrink-0">
                  {song.img_url && <img src={proxyImg(song.img_url)} alt="" loading="lazy" className="w-full h-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{song.title}</div>
                  <div className="text-xs text-gray-400 truncate flex items-center gap-1.5">
                    {song.artist || '—'}
                    {platformLabel && <span className="px-1 rounded bg-primary/10 text-primary text-[9px]">{platformLabel}</span>}
                  </div>
                </div>
                {song.album && <span className="hidden sm:block text-xs text-gray-400 truncate max-w-[120px]">{song.album}</span>}
              </button>
              <button
                onClick={() => toggleFavorite(song)}
                className="grid place-items-center w-8 h-8 rounded-full text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors shrink-0"
                title="取消收藏"
              >
                <Heart size={14} className="fill-current" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}