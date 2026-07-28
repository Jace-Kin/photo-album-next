'use client'

import { useState } from 'react'
import { Music, X, Minimize2 } from 'lucide-react'

interface MusicPlayerProps {
  onClose: () => void
}

export default function MusicPlayer({ onClose }: MusicPlayerProps) {
  const [isMinimized, setIsMinimized] = useState(false)

  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className="fixed bottom-4 right-4 z-50 w-12 h-12 bg-primary text-white rounded-full shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors touch-manipulation"
      >
        <Music size={20} />
      </button>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-4xl h-[80vh] sm:h-[70vh] md:h-[65vh] lg:h-[60vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100">Music Player</h3>
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setIsMinimized(true)}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 touch-manipulation"
              title="Minimize"
            >
              <Minimize2 size={16} />
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 touch-manipulation"
              title="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex-1 p-2 sm:p-4">
          <iframe
            src="/listen1/listen1.html"
            className="w-full h-full border-none"
            title="Music Player"
          />
        </div>
      </div>
    </div>
  )
}
