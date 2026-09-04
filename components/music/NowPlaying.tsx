'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Play, Pause, SkipBack, SkipForward } from 'lucide-react'
import type { Listen1Bridge } from '@/lib/hooks/useListen1Bridge'
import { proxyImg, formatTime, PLATFORM_LABEL } from './utils'

interface NowPlayingProps {
  bridge: Listen1Bridge
  onClose: () => void
}

interface LyricLine {
  time: number
  text: string
  tr?: string
}

export function NowPlaying({ bridge, onClose }: NowPlayingProps) {
  const { currentPlaying, isPlaying, progress, playerControl } = bridge
  const [lyrics, setLyrics] = useState<LyricLine[]>([])
  const [activeLyric, setActiveLyric] = useState(-1)
  const lyricRef = useRef<HTMLDivElement>(null)

  // 轮询读取歌词 + 当前歌词行
  useEffect(() => {
    const sample = () => {
      const d = bridge.readLyrics()
      setLyrics(d.lines)
      setActiveLyric(d.lineNumber)
    }
    const id = setInterval(sample, 500)
    return () => clearInterval(id)
  }, [bridge])

  // 当前歌词行滚动到可视区
  useEffect(() => {
    const c = lyricRef.current?.querySelector('[data-active="true"]') as HTMLElement | null
    c?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeLyric])

  const cover = proxyImg(currentPlaying?.img_url)
  const platformLabel = currentPlaying?.source ? PLATFORM_LABEL[currentPlaying.source] : null

  return (
    <div className="absolute inset-0 z-50 flex flex-col overflow-hidden">
      {/* 动态背景:模糊封面放大 */}
      {cover && (
        <div className="absolute inset-0 z-0">
          <img src={cover} alt="" className="w-full h-full object-cover scale-150 blur-3xl opacity-60 dark:opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-b from-white/85 via-white/70 to-white/90 dark:from-black/80 dark:via-black/70 dark:to-black/85" />
        </div>
      )}

      {/* 关闭按钮 */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-30 grid place-items-center w-10 h-10 rounded-full bg-white/40 dark:bg-black/30 backdrop-blur-md text-gray-700 dark:text-gray-200 hover:bg-white/60 dark:hover:bg-black/50 transition-colors"
      >
        <ChevronDown size={20} />
      </button>

      <div className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-16 px-6 py-8 min-h-0">
        {/* 左:大封面 */}
        <div className="flex-shrink-0 flex flex-col items-center gap-5">
          <div className={`relative w-48 h-48 sm:w-56 sm:h-56 lg:w-64 lg:h-64 rounded-2xl overflow-hidden shadow-2xl bg-primary/10 transition-transform duration-500 ${isPlaying ? 'scale-100' : 'scale-95'}`}>
            {cover ? (
              <img src={cover} alt={currentPlaying?.title || ''} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full grid place-items-center text-primary/20"><Play size={56} /></div>
            )}
          </div>
          <div className="text-center max-w-xs">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{currentPlaying?.title || '未在播放'}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 truncate flex items-center justify-center gap-2">
              {currentPlaying?.artist || '—'}
              {currentPlaying?.album && <span className="text-gray-400">· {currentPlaying.album}</span>}
              {platformLabel && <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-primary/20 text-primary font-medium">{platformLabel}</span>}
            </p>
          </div>
        </div>

        {/* 右:歌词(竖排小屏也限高滚动,长歌词不再溢出不可见) */}
        <div ref={lyricRef} className="flex-1 min-h-0 max-w-lg max-h-[55vh] overflow-y-auto scrollbar-hide text-center lg:text-left lg:max-h-[60vh]">
          {lyrics.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">暂无歌词</div>
          ) : (
            lyrics.map((line, i) => (
              <div
                key={i}
                data-active={i === activeLyric}
                className={`py-2 transition-all duration-300 ${i === activeLyric ? 'text-lg sm:text-xl font-bold text-gray-900 dark:text-white scale-[1.02]' : 'text-base text-gray-500 dark:text-gray-400 opacity-60'}`}
              >
                {line.text || '♪'}
                {line.tr && i === activeLyric && (
                  <div className="text-sm font-normal text-primary/80 mt-0.5">{line.tr}</div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* 底部:进度 + 控制(底部小横条安全区) */}
      <div className="relative z-20 shrink-0 px-6 py-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400 w-10 text-right">{formatTime(progress.pos)}</span>
          <div className="flex-1 h-1.5 rounded-full bg-white/30 dark:bg-white/10 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${progress.duration > 0 ? (progress.pos / progress.duration) * 100 : 0}%`, background: 'linear-gradient(90deg,#f5b8b7,#c25b5a)' }} />
          </div>
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400 w-10">{formatTime(progress.duration)}</span>
        </div>
        <div className="flex items-center justify-center gap-6">
          <button onClick={playerControl.prev} className="grid place-items-center w-10 h-10 rounded-full text-gray-700 dark:text-gray-200 hover:text-primary transition-colors">
            <SkipBack size={20} className="fill-current" />
          </button>
          <button
            onClick={playerControl.togglePlayPause}
            className="grid place-items-center w-14 h-14 rounded-full text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg,#f5b8b7 0%,#c25b5a 100%)' }}
          >
            {isPlaying ? <Pause size={24} className="fill-current" /> : <Play size={24} className="fill-current ml-1" />}
          </button>
          <button onClick={playerControl.next} className="grid place-items-center w-10 h-10 rounded-full text-gray-700 dark:text-gray-200 hover:text-primary transition-colors">
            <SkipForward size={20} className="fill-current" />
          </button>
        </div>
      </div>
    </div>
  )
}
