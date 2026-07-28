'use client'

import { Moon, Sun } from 'lucide-react'
import { usePhotoStore } from '@/lib/store'

export default function ThemeToggle() {
  const { theme, toggleTheme } = usePhotoStore()
  const isDark = theme === 'dark'

  return (
    <button
      onClick={toggleTheme}
      className="action-btn w-10 h-10 dark:text-gray-300 dark:hover:text-white"
      title={isDark ? '切换到浅色主题' : '切换到深色主题'}
      aria-label={isDark ? '切换到浅色主题' : '切换到深色主题'}
    >
      {isDark ? (
        <Sun size={20} className="text-yellow-400" />
      ) : (
        <Moon size={20} className="text-gray-600 dark:text-gray-300" />
      )}
    </button>
  )
}