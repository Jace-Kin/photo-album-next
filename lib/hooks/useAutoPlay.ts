'use client'

import { useCallback } from 'react'
import { usePhotoStore } from '../store'

// P1-A 修复:原 setInterval 推进 store.currentPhotoIndex 是零消费死循环(startAutoPlay 的
// useCallback 依 currentPhotoIndex -> 回调重建 -> effect 重启 interval -> 自激重渲染)。
// 真正翻页由 GalleryClient 的 setTimeout(作用在 usePhotoModal 的 local index)驱动,
// 本 hook 现仅管播放开关状态,不再触碰任何 index,也不再返回 currentPhotoIndex/setCurrentPhotoIndex。
// totalPhotos 参数保留为可选以兼容现有调用方,实际已不使用。
export function useAutoPlay(_totalPhotos?: number) {
  const isAutoPlaying = usePhotoStore((s) => s.isAutoPlaying)
  const setIsAutoPlaying = usePhotoStore((s) => s.setIsAutoPlaying)
  const toggleAutoPlay = useCallback(() => setIsAutoPlaying(!isAutoPlaying), [isAutoPlaying, setIsAutoPlaying])
  const startAutoPlay = useCallback(() => setIsAutoPlaying(true), [setIsAutoPlaying])
  const stopAutoPlay = useCallback(() => setIsAutoPlaying(false), [setIsAutoPlaying])
  return { isAutoPlaying, toggleAutoPlay, startAutoPlay, stopAutoPlay }
}
