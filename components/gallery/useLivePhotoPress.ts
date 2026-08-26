'use client'

import { useEffect, useRef, useState } from 'react'
import type { Photo } from '@/types'

// 实况照片长按预览(从 PhotoTileGrid 的 SortablePhotoCard 抽出):
// 按住含动态视频的 tile 400ms 后叠加播放 motion mp4,松开停止;
// 长按会吞掉随后的 click(通过 didLongPressRef 标记),不影响普通点击与拖拽。
interface UseLivePhotoPressOptions {
  photo: Photo
  hasLivePhoto: boolean
  isEditMode: boolean
}

export function useLivePhotoPress({ photo, hasLivePhoto, isEditMode }: UseLivePhotoPressOptions) {
  const [isLiveActive, setIsLiveActive] = useState(false)
  const liveVideoRef = useRef<HTMLVideoElement>(null)
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 长按标记:onPointerUp 触发的 click 里据此忽略一次点击
  const didLongPressRef = useRef(false)

  useEffect(() => () => { if (pressTimerRef.current) clearTimeout(pressTimerRef.current) }, [])

  useEffect(() => {
    const v = liveVideoRef.current; if (!v) return
    if (isLiveActive) { v.muted = true; v.loop = true; try { v.currentTime = 0 } catch {} v.play().catch(() => {}) }
    else v.pause()
  }, [isLiveActive, photo.id])

  const startPress = (e: React.PointerEvent) => {
    if (!hasLivePhoto || isEditMode) return
    if (e.button !== 0 && e.pointerType !== 'touch') return
    pressTimerRef.current = setTimeout(() => { setIsLiveActive(true); didLongPressRef.current = true }, 400)
  }
  const endPress = () => {
    if (pressTimerRef.current) { clearTimeout(pressTimerRef.current); pressTimerRef.current = null }
    setIsLiveActive(false); setTimeout(() => { didLongPressRef.current = false }, 50)
  }

  return { isLiveActive, liveVideoRef, didLongPressRef, startPress, endPress }
}
