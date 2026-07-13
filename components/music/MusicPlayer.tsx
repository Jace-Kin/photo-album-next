'use client'

import { useState } from 'react'
import { X, Minimize2 } from 'lucide-react'
import { useIsMobile, useIsTablet } from '@/lib/hooks'

interface MusicPlayerProps {
  onClose: () => void
}

export default function MusicPlayer({ onClose }: MusicPlayerProps) {
  const [isMinimized, setIsMinimized] = useState(false)
  const isMobile = useIsMobile()
  const isTablet = useIsTablet()

  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className={`fixed bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors z-50 ${
          isMobile ? 'bottom-20 right-4 w-12 h-12' : 'bottom-6 right-6 w-14 h-14'
        }`}

        title="恢复播放器"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={isMobile ? 20 : 24}
          height={isMobile ? 20 : 24}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      </button>
    )
  }

  if (isMobile) {
    return (
      <div className="fixed inset-0 bg-black/50 dark:bg-black/90 backdrop-blur-sm flex flex-col z-50">
        <div className="flex items-center justify-between p-2 border-b border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">音乐播放器</h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(true)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
              title="月€灏忓寲"
              title="最小化"
              <Minimize2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
              title="关闭"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1">
          <iframe
            src="/listen1/listen1.html"
            className="w-full h-full border-none"
            title="Listen1 音乐播放器
            title="Listen1 音乐播放器"
        </div>
      </div>
    )
  }

  if (isTablet) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-3xl h-[85vh] overflow-hidden">
          <div className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">音乐播放器</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsMinimized(true)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
                title="月€灏忓寲"
              title="最小化"
                <Minimize2 size={16} />
              </button>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
                title="关闭"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="h-[calc(100%-48px)]">
            <iframe
              src="/listen1/listen1.html"
              className="w-full h-full border-none"
              title="Listen1 音乐播放器
              title="Listen1 音乐播放器"
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] overflow-hidden">
        <div className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-200">音乐播放器</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMinimized(true)}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
              title="月€灏忓寲"
              title="最小化"
              <Minimize2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-400"
              title="关闭"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="h-[calc(100%-48px)]">
          <iframe
            src="/listen1/listen1.html"
            className="w-full h-full border-none"
            title="Listen1 音乐播放器
              title="Listen1 音乐播放器"
        </div>
      </div>
    </div>
  )
}
