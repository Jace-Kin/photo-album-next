'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { Play, Pause, SkipBack, SkipForward, Repeat, Repeat1, Shuffle, Volume2, VolumeX, ListMusic, ChevronUp, Heart } from 'lucide-react'
import type { Listen1Bridge, Listen1Song } from '@/lib/hooks/useListen1Bridge'
import { proxyImg, formatTime, PLATFORM_LABEL } from './utils'

interface PlayerBarProps {
  bridge: Listen1Bridge
  onTogglePlaylist: () => void
  onOpenNowPlaying: () => void
  playlistOpen: boolean
}

const LOOP_ICON = [Repeat, Shuffle, Repeat1] // 0=顺序,1=随机,2=单曲
const LOOP_TITLE = ['顺序播放', '随机播放', '单曲循环']

export function PlayerBar({ bridge, onTogglePlaylist, onOpenNowPlaying, playlistOpen }: PlayerBarProps) {
  const { isPlaying, currentPlaying, progress, volume, loopMode, playerControl, isFavorite, toggleFavorite } = bridge
  const barRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [hoverRatio, setHoverRatio] = useState<number | null>(null)

  const ratio = progress.duration > 0 ? progress.pos / progress.duration : 0
  const displayRatio = dragging && hoverRatio !== null ? hoverRatio : ratio

  const seekFromEvent = useCallback((clientX: number) => {
    const el = barRef.current
    if (!el || progress.duration <= 0) return 0
    const rect = el.getBoundingClientRect()
    const r = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return r
  }, [progress.duration])

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    setDragging(true)
    const r = seekFromEvent(e.clientX)
    setHoverRatio(r)
  }, [seekFromEvent])

  useEffect(() => {
    if (!dragging) return
    const move = (e: PointerEvent) => setHoverRatio(seekFromEvent(e.clientX))
    const up = (e: PointerEvent) => {
      const r = seekFromEvent(e.clientX)
      playerControl.seek(r)
      setDragging(false)
      setHoverRatio(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [dragging, seekFromEvent, playerControl])

  const LoopIcon = LOOP_ICON[loopMode] || Repeat
  const cover = proxyImg(currentPlaying?.img_url)
  const platformLabel = currentPlaying?.source ? PLATFORM_LABEL[currentPlaying.source] || currentPlaying.source : null

  return (
    <div className="relative z-30 flex items-center gap-3 sm:gap-4 h-16 sm:h-20 px-3 sm:px-5 border-t border-black/5 dark:border-white/5 shrink-0">
      {/* 左:封面 + 信息 */}
      <button
        onClick={onOpenNowPlaying}
        className="flex items-center gap-3 min-w-0 flex-shrink-0 group"
        title="展开详情"
      >
        <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden shadow-md bg-primary/10 shrink-0">
          {cover ? (
            <img src={cover} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
          ) : (
            <div className="w-full h-full grid place-items-center text-primary/40">
              <Play size={18} />
            </div>
          )}
          <div className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
            <ChevronUp size={16} className="text-white" />
          </div>
        </div>
        <div className="hidden sm:block min-w-0 max-w-[160px]">
          <div className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
            {currentPlaying?.title || '未在播放'}
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400 truncate flex items-center gap-1.5">
            {currentPlaying?.artist || '—'}
            {platformLabel && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-primary/15 text-primary font-medium">
                {platformLabel}
              </span>
            )}
          </div>
        </div>
        {/* 收藏按钮 */}
        {currentPlaying && currentPlaying.id && (
          <button
            onClick={() => toggleFavorite(currentPlaying)}
            className={`grid place-items-center w-8 h-8 rounded-full transition-colors shrink-0 ${isFavorite(currentPlaying.id) ? 'text-red-400' : 'text-gray-400 hover:text-red-400'}`}
            title={isFavorite(currentPlaying.id) ? '取消收藏' : '收藏'}
          >
            <Heart size={15} className={isFavorite(currentPlaying.id) ? 'fill-current' : ''} />
          </button>
        )}
      </button>

      {/* 中:播放控制 + 进度 */}
      <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
        <div className="flex items-center gap-4 sm:gap-5">
          <button
            onClick={() => playerControl.setLoopMode(loopMode === 0 ? 'shuffle' : loopMode === 1 ? 'one' : 'all')}
            className={`grid place-items-center w-8 h-8 rounded-full transition-colors ${loopMode > 0 ? 'text-primary' : 'text-gray-500 dark:text-gray-400 hover:text-primary'}`}
            title={LOOP_TITLE[loopMode] || '顺序播放'}
          >
            <LoopIcon size={15} />
          </button>
          <button onClick={playerControl.prev} className="grid place-items-center w-9 h-9 rounded-full text-gray-700 dark:text-gray-200 hover:text-primary transition-colors" title="上一首">
            <SkipBack size={18} className="fill-current" />
          </button>
          <button
            onClick={playerControl.togglePlayPause}
            className="grid place-items-center w-10 h-10 sm:w-11 sm:h-11 rounded-full text-white shadow-lg transition-all hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg,#f5b8b7 0%,#c25b5a 100%)' }}
            title={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? <Pause size={18} className="fill-current" /> : <Play size={18} className="fill-current ml-0.5" />}
          </button>
          <button onClick={playerControl.next} className="grid place-items-center w-9 h-9 rounded-full text-gray-700 dark:text-gray-200 hover:text-primary transition-colors" title="下一首">
            <SkipForward size={18} className="fill-current" />
          </button>
          <button
            onClick={onTogglePlaylist}
            className={`grid place-items-center w-8 h-8 rounded-full transition-colors ${playlistOpen ? 'text-primary' : 'text-gray-500 dark:text-gray-400 hover:text-primary'}`}
            title="播放队列"
          >
            <ListMusic size={15} />
          </button>
        </div>
        {/* 进度条:全端可见(pointer 事件天然支持触屏拖动),小屏窄一点但可 seek */}
        <div className="flex items-center gap-2 w-full max-w-xl">
          <span className="text-[11px] tabular-nums text-gray-400 dark:text-gray-500 w-9 text-right">
            {formatTime((dragging && hoverRatio !== null ? hoverRatio : 1) * progress.duration || progress.pos)}
          </span>
          <div
            ref={barRef}
            onPointerDown={onPointerDown}
            className="group relative flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 cursor-pointer"
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                width: `${displayRatio * 100}%`,
                background: 'linear-gradient(90deg,#f5b8b7,#c25b5a)',
              }}
            />
            <div
              className="absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ left: `${displayRatio * 100}%`, border: '2px solid #c25b5a' }}
            />
          </div>
          <span className="text-[11px] tabular-nums text-gray-400 dark:text-gray-500 w-9">
            {formatTime(progress.duration)}
          </span>
        </div>
      </div>

      {/* 右:音量 */}
      <div className="hidden md:flex items-center gap-2 shrink-0 pr-1">
        <button
          onClick={() => playerControl.setVolume(volume > 0 ? 0 : 80)}
          className="grid place-items-center w-8 h-8 rounded-full text-gray-500 dark:text-gray-400 hover:text-primary transition-colors shrink-0"
          title={volume > 0 ? '静音' : '恢复音量'}
        >
          {volume > 0 ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => playerControl.setVolume(Number(e.target.value))}
          className="w-20 h-1.5 accent-[#c25b5a] cursor-pointer"
        />
      </div>
    </div>
  )
}
