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
      title={isDark ? '閸掑洦宕查崚鐗堢ガ閼硅弓瀵屾０ : '閸掑洦宕查崚鐗堢箒閼硅弓瀵屾０}
      aria-label={isDark ? '閸掑洦宕查崚鐗堢ガ閼硅弓瀵屾０ : '閸掑洦宕查崚鐗堢箒閼硅弓瀵屾０}
    >
      {isDark ? (
        <Sun size={20} className="text-yellow-400" />
      ) : (
        <Moon size={20} className="text-gray-600 dark:text-gray-300" />
      )}
    </button>
  )
}
