'use client'

import { useState } from 'react'
import { Home, Search, Disc3, Music2, Heart, ChevronLeft, ChevronRight, Radio, Flame } from 'lucide-react'

// 7 个音乐平台(对应 Listen1 app.js sourceList)
const PLATFORMS: { id: string; label: string; color: string }[] = [
  { id: 'netease', label: '网易云', color: '#e60026' },
  { id: 'qq', label: 'QQ音乐', color: '#31c27c' },
  { id: 'kugou', label: '酷狗', color: '#2ca2f9' },
  { id: 'kuwo', label: '酷我', color: '#ff9f00' },
  { id: 'bilibili', label: 'B站', color: '#fb7299' },
  { id: 'migu', label: '咪咕', color: '#ed1c24' },
  { id: 'taihe', label: '太合', color: '#6f5acf' },
]

interface SidebarProps {
  activeTag: number
  activePlatform: string | null
  onTag: (tag: number) => void
  onPlatform: (platform: string) => void
  onSearch: () => void
  onLocalMusic: () => void
  onNowPlaying: () => void
  onFavorites: () => void
  onBack: () => void
  onForward: () => void
  onTopLists: () => void
}

export function Sidebar({
  activeTag,
  activePlatform,
  onTag,
  onPlatform,
  onSearch,
  onLocalMusic,
  onNowPlaying,
  onFavorites,
  onBack,
  onForward,
  onTopLists,
}: SidebarProps) {
  return (
    <aside
      className="hidden lg:flex flex-col w-56 shrink-0 border-r border-black/5 dark:border-white/5"
      onWheel={(e) => e.stopPropagation()}
    >
      {/* 品牌区:Music 花体字标识(保留并强化) */}
      <div className="flex flex-col gap-0.5 px-5 pt-4 pb-3 shrink-0">
        <span className="font-bellamy-stevenson text-[26px] leading-none text-gray-800 dark:text-gray-100 tracking-wide">
          Music
        </span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-primary/70 font-medium">
          溪溪音乐
        </span>
      </div>

      {/* 窗口导航 */}
      <div className="flex items-center gap-1 px-3 pb-1 shrink-0">
        <button
          onClick={onBack}
          className="grid place-items-center w-7 h-7 rounded-full text-gray-400 hover:bg-primary/15 hover:text-primary transition-colors"
          title="后退"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          onClick={onForward}
          className="grid place-items-center w-7 h-7 rounded-full text-gray-400 hover:bg-primary/15 hover:text-primary transition-colors"
          title="前进"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-hide px-3 pb-4 space-y-0.5">
        <NavButton icon={Home} label="发现音乐" active={activeTag === 2 && !activePlatform} onClick={() => onTag(2)} />
        <div className="ml-7 space-y-0.5 border-l-2 border-primary/20 pl-2">
          <NavButton icon={Flame} label="排行榜" active={false} onClick={onTopLists} />
        </div>
        <NavButton icon={Search} label="搜索" active={activeTag === 3} onClick={onSearch} />
        <NavButton icon={Heart} label="收藏歌曲" active={false} onClick={onFavorites} accent />
        <NavButton icon={Disc3} label="本地音乐" active={false} onClick={onLocalMusic} />
        <NavButton icon={Music2} label="正在播放" active={false} onClick={onNowPlaying} accent />

        <div className="pt-5 pb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          音乐平台
        </div>
        {PLATFORMS.map((p) => (
          <PlatformButton
            key={p.id}
            label={p.label}
            color={p.color}
            active={activePlatform === p.id}
            onClick={() => onPlatform(p.id)}
          />
        ))}
      </nav>
    </aside>
  )
}

function NavButton({
  icon: Icon,
  label,
  active,
  onClick,
  accent,
}: {
  icon: typeof Home
  label: string
  active: boolean
  onClick: () => void
  accent?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
        active
          ? 'text-white shadow-[0_4px_14px_rgba(194,91,90,0.4)]'
          : 'text-gray-600 dark:text-gray-300 hover:bg-primary/10 hover:text-primary'
      }`}
      style={active ? { background: 'linear-gradient(135deg,#f5b8b7 0%,#c25b5a 100%)' } : undefined}
    >
      <Icon size={16} className={`shrink-0 ${active ? '' : 'group-hover:scale-110 transition-transform'}`} />
      <span className="truncate font-medium">{label}</span>
      {accent && !active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
    </button>
  )
}

function PlatformButton({
  label,
  color,
  active,
  onClick,
}: {
  label: string
  color: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm transition-all duration-200 ${
        active
          ? 'bg-primary/15 text-primary'
          : 'text-gray-600 dark:text-gray-300 hover:bg-primary/8 hover:text-primary'
      }`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0 transition-transform group-hover:scale-125"
        style={{ background: color }}
      />
      <span className="truncate font-medium">{label}</span>
      {active && <Radio size={13} className="ml-auto text-primary" />}
    </button>
  )
}

/**
 * 移动端底部导航栏:<414px 时侧边栏整体隐藏,原本 7 个平台/收藏/排行榜入口全部不可达。
 * 双排图标栏把核心入口还回来;返回/前进交给 ContentView 顶栏的返回键,不在此重复。
 */
export function MobileTabBar({
  activeTag,
  activePlatform,
  onTag,
  onPlatform,
  onSearch,
  onLocalMusic,
  onNowPlaying,
  onFavorites,
  onTopLists,
}: Pick<SidebarProps, 'activeTag' | 'activePlatform' | 'onTag' | 'onPlatform' | 'onSearch' | 'onLocalMusic' | 'onNowPlaying' | 'onFavorites' | 'onTopLists'>) {
  const [platformsOpen, setPlatformsOpen] = useState(false)

  const tabs: { key: string; icon: typeof Home; label: string; active: boolean; onClick: () => void }[] = [
    { key: 'home', icon: Home, label: '发现', active: activeTag === 2 && !activePlatform, onClick: () => onTag(2) },
    { key: 'toplists', icon: Flame, label: '排行榜', active: false, onClick: onTopLists },
    { key: 'search', icon: Search, label: '搜索', active: activeTag === 3, onClick: onSearch },
    { key: 'favorites', icon: Heart, label: '收藏', active: false, onClick: onFavorites },
    { key: 'local', icon: Disc3, label: '本地', active: false, onClick: onLocalMusic },
    { key: 'playing', icon: Music2, label: '播放', active: false, onClick: onNowPlaying },
  ]

  return (
    <nav className="lg:hidden shrink-0 border-t border-black/5 dark:border-white/5 bg-white/60 dark:bg-gray-900/60 pb-[env(safe-area-inset-bottom)]">
      {/* 平台展开区:7 个平台按色点排列,选中高亮 */}
      {platformsOpen && (
        <div className="flex flex-wrap gap-1.5 px-3 pt-2.5 pb-1">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              onClick={() => onPlatform(p.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                activePlatform === p.id
                  ? 'bg-primary/15 text-primary'
                  : 'text-gray-600 dark:text-gray-300 bg-black/5 dark:bg-white/5'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-around px-1 py-1.5">
        {tabs.map(({ key, icon: Icon, label, active, onClick }) => (
          <button
            key={key}
            onClick={() => {
              if (key === 'home') setPlatformsOpen(false)
              onClick()
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-w-[44px] py-1 rounded-lg transition-colors ${
              active ? 'text-primary' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <Icon size={20} />
            <span className="text-[10px] leading-none">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
