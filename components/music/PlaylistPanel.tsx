'use client'

import { ListMusic, X, Trash2 } from 'lucide-react'
import type { Listen1Bridge } from '@/lib/hooks/useListen1Bridge'
import { proxyImg, PLATFORM_LABEL } from './utils'

interface PlaylistPanelProps {
  bridge: Listen1Bridge
  open: boolean
  onClose: () => void
}

export function PlaylistPanel({ bridge, open, onClose }: PlaylistPanelProps) {
  const { playlist, currentPlaying } = bridge

  return (
    <div
      className={`absolute right-0 top-0 bottom-0 z-40 w-72 sm:w-80 flex flex-col bg-white/90 dark:bg-gray-900/90 backdrop-blur-2xl border-l border-black/5 dark:border-white/5 transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}
    >
      <div className="flex items-center justify-between px-4 h-14 shrink-0 border-b border-black/5 dark:border-white/5">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-gray-100">
          <ListMusic size={16} className="text-primary" />
          播放队列
          <span className="text-xs font-normal text-gray-400">{playlist.length}</span>
        </div>
        <button onClick={onClose} className="grid place-items-center w-7 h-7 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-2">
        {playlist.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
            <ListMusic size={32} className="opacity-30" />
            <span className="text-sm">队列为空</span>
          </div>
        ) : (
          playlist.map((song, i) => {
            const isCurrent = currentPlaying?.id === song.id
            const platformLabel = song.source ? PLATFORM_LABEL[song.source] : null
            return (
              <button
                key={song.id || i}
                onClick={() => song.id && bridge.playerControl.playById(song.id)}
                className={`group flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-left transition-colors ${isCurrent ? 'bg-primary/15' : 'hover:bg-primary/8'}`}
              >
                <div className="w-5 text-center shrink-0">
                  {isCurrent ? (
                    <span className="flex items-end justify-center gap-0.5 h-3.5">
                      <span className="w-0.5 bg-primary rounded-full animate-[pulse_1s_ease-in-out_infinite]" style={{ height: '60%' }} />
                      <span className="w-0.5 bg-primary rounded-full animate-[pulse_0.8s_ease-in-out_infinite]" style={{ height: '100%' }} />
                      <span className="w-0.5 bg-primary rounded-full animate-[pulse_1.2s_ease-in-out_infinite]" style={{ height: '75%' }} />
                    </span>
                  ) : (
                    <span className="text-xs tabular-nums text-gray-400 group-hover:hidden">{i + 1}</span>
                  )}
                </div>
                <div className="w-9 h-9 rounded overflow-hidden bg-primary/10 shrink-0">
                  {song.img_url && <img src={proxyImg(song.img_url)} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-xs font-medium truncate ${isCurrent ? 'text-primary' : 'text-gray-800 dark:text-gray-200'}`}>
                    {song.title}
                  </div>
                  <div className="text-[11px] text-gray-400 truncate flex items-center gap-1">
                    {song.artist || '—'}
                    {platformLabel && <span className="px-1 rounded bg-primary/10 text-primary text-[9px]">{platformLabel}</span>}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>

      {playlist.length > 0 && (
        <div className="shrink-0 px-3 py-2 border-t border-black/5 dark:border-white/5">
          <button
            onClick={() => bridge.playerControl.clearPlaylist()}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-500 transition-colors"
          >
            <Trash2 size={13} />
            清空队列
          </button>
        </div>
      )}
    </div>
  )
}
