'use client'

import { useCallback, useState } from 'react'
import type { Listen1Song } from './useListen1Bridge'

// 收藏功能独立 hook(从 useListen1Bridge 拆出):
// 持久化到 localStorage + 服务端文件(/api/music-data),不依赖 iframe,
// 与桥接层唯一的耦合是歌曲类型(仅类型引用,无运行时循环依赖)。
const FAVORITES_KEY = 'music_player_favorites'

export function useFavorites() {
  const [favorites, setFavorites] = useState<Listen1Song[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const stored = localStorage.getItem(FAVORITES_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })

  // 同步收藏数据到服务端文件(确保重启服务器后数据不丢失)
  const syncFavoritesToServer = useCallback(async (favs: Listen1Song[]) => {
    try {
      await fetch('/api/music-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: FAVORITES_KEY, value: favs }),
      })
    } catch {
      // ignore - 服务端同步失败不影响本地使用
    }
  }, [])

  // 启动时从服务端加载收藏数据
  const loadFavoritesFromServer = useCallback(async () => {
    try {
      const res = await fetch('/api/music-data')
      if (res.ok) {
        const data = await res.json()
        const serverFavs = data[FAVORITES_KEY] as Listen1Song[] | undefined
        if (serverFavs && Array.isArray(serverFavs) && serverFavs.length > 0) {
          // 如果服务端有数据且本地没有，使用服务端数据
          const local = localStorage.getItem(FAVORITES_KEY)
          const localFavs = local ? JSON.parse(local) : []
          if (localFavs.length === 0) {
            setFavorites(serverFavs)
            localStorage.setItem(FAVORITES_KEY, JSON.stringify(serverFavs))
          } else {
            // 合并本地和服务端数据，以本地为准并同步到服务端
            await syncFavoritesToServer(localFavs)
          }
        }
      }
    } catch {
      // ignore
    }
  }, [syncFavoritesToServer])

  const saveFavorites = useCallback((favs: Listen1Song[]) => {
    setFavorites(favs)
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs))
    } catch {
      // ignore
    }
    // 异步同步到服务端
    syncFavoritesToServer(favs)
  }, [syncFavoritesToServer])

  const isFavorite = useCallback((id: string): boolean => {
    return favorites.some((s) => s.id === id)
  }, [favorites])

  const toggleFavorite = useCallback((song: Listen1Song) => {
    if (!song.id) return
    if (favorites.some((s) => s.id === song.id)) {
      saveFavorites(favorites.filter((s) => s.id !== song.id))
    } else {
      saveFavorites([...favorites, { ...song, addedAt: Date.now() } as Listen1Song & { addedAt: number }])
    }
  }, [favorites, saveFavorites])

  const removeFavorite = useCallback((id: string) => {
    saveFavorites(favorites.filter((s) => s.id !== id))
  }, [favorites, saveFavorites])

  return { favorites, loadFavoritesFromServer, isFavorite, toggleFavorite, removeFavorite } as const
}
