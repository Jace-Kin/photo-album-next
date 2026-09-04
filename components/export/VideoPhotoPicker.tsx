'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { X, CheckCircle, Circle, Film, Ban } from 'lucide-react'
import type { Photo } from '@/types'
import { SLIDESHOW, resolvePerPhoto, estimateDurationSec } from '@/lib/export/slideshow-config'

// 幻灯片视频的照片可视化选择器。
// 选择模型(桌面):
//   普通点击 = 切换选中;Ctrl/⌘+点击 = 切换;Shift+点击 = 从上次锚点范围选择;
//   按住拖动 = 刷选(划过的全部按首个格子切换后的目标态设置)。
// 触屏:点按切换(不做拖动刷选,避免与滚动冲突)。
// 视频:显示但禁选(幻灯片只收静态图)。上限 MAX_PHOTOS,超出禁止继续选择。

interface VideoPhotoPickerProps {
  photos: Photo[]
  onConfirm: (ids: string[]) => void
  onCancel: () => void
}

const fmtDur = (sec: number) => {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`
}

export default function VideoPhotoPicker({ photos, onConfirm, onCancel }: VideoPhotoPickerProps) {
  const selectable = useMemo(() => photos.filter((p) => p.type !== 'video'), [photos])
  const selectableIds = useMemo(() => selectable.map((p) => p.id), [selectable])
  const idToIndex = useMemo(() => {
    const m = new Map<string, number>()
    selectableIds.forEach((id, i) => m.set(id, i))
    return m
  }, [selectableIds])

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const anchorRef = useRef<number | null>(null)
  const paintingRef = useRef<{ mode: boolean } | null>(null)
  const [isOverLimit, setIsOverLimit] = useState(false)
  const [bottomFade, setBottomFade] = useState(false)

  const count = selected.size
  const perPhoto = resolvePerPhoto(count)
  const duration = estimateDurationSec(count, perPhoto)
  const canConfirm = count > 0 && count <= SLIDESHOW.MAX_PHOTOS

  // 上限抖动提示:超限时短暂标红
  useEffect(() => {
    if (count <= SLIDESHOW.MAX_PHOTOS) return undefined
    setIsOverLimit(true)
    const t = setTimeout(() => setIsOverLimit(false), 1200)
    return () => clearTimeout(t)
  }, [count])

  // 底部渐隐遮罩:滚动后出现,提示下方还有内容
  useEffect(() => {
    const el = document.getElementById('picker-scroll')
    if (!el) return
    const onScroll = () => setBottomFade(el.scrollTop + el.clientHeight < el.scrollHeight - 24)
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < SLIDESHOW.MAX_PHOTOS) next.add(id)
      return next
    })
  }

  const rangeSelect = (from: number, to: number) => {
    const [lo, hi] = from <= to ? [from, to] : [to, from]
    setSelected((prev) => {
      const next = new Set(prev)
      for (let i = lo; i <= hi; i++) {
        if (next.size >= SLIDESHOW.MAX_PHOTOS) break
        next.add(selectableIds[i])
      }
      return next
    })
  }

  const handleItemClick = (e: React.MouseEvent, photo: Photo) => {
    if (photo.type === 'video') return
    const idx = idToIndex.get(photo.id) ?? 0
    if (e.shiftKey && anchorRef.current !== null) {
      // Shift:范围选择,锚点不移动
      rangeSelect(anchorRef.current, idx)
      return
    }
    anchorRef.current = idx
    toggleOne(photo.id)
  }

  // 拖动刷选:按下记录目标态(该格切换后的状态),划过的格子统一设为目标态
  const handlePaintStart = (e: React.MouseEvent, photo: Photo) => {
    if (photo.type === 'video' || e.button !== 0) return
    if (e.shiftKey || e.ctrlKey || e.metaKey) return // 修饰键走 click 精确选择
    const idx = idToIndex.get(photo.id) ?? 0
    anchorRef.current = idx
    const willSelect = !selected.has(photo.id)
    if (willSelect && selected.size >= SLIDESHOW.MAX_PHOTOS) return
    paintingRef.current = { mode: willSelect }
    applyPaint(photo.id, willSelect)
    e.preventDefault()
  }
  const applyPaint = (id: string, mode: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (mode) {
        if (next.size >= SLIDESHOW.MAX_PHOTOS) return prev
        next.add(id)
      } else next.delete(id)
      return next
    })
  }
  const handlePaintEnter = (photo: Photo) => {
    const painting = paintingRef.current
    if (!painting) return
    if (photo.type === 'video') return
    const sel = painting.mode
    if (sel && selected.size >= SLIDESHOW.MAX_PHOTOS) return
    applyPaint(photo.id, sel)
  }
  useEffect(() => {
    const stop = () => { paintingRef.current = null }
    window.addEventListener('mouseup', stop)
    return () => window.removeEventListener('mouseup', stop)
  }, [])

  const selectAll = () => setSelected(new Set(selectableIds.slice(0, SLIDESHOW.MAX_PHOTOS)))
  const clearAll = () => setSelected(new Set())

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-2 sm:p-6">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl h-full max-h-[92dvh] flex flex-col overflow-hidden">
        {/* 头部:移动端两行(标题+关闭 / 全选清空+计数),桌面单行 */}
        <div className="px-3 sm:px-4 pt-3 sm:pt-4 pb-2 sm:pb-3 border-b border-gray-100 dark:border-gray-700 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-lg font-medium text-gray-800 dark:text-gray-100 truncate">选择幻灯片照片</h3>
            <button
              type="button"
              onClick={onCancel}
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400"
              aria-label="关闭"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex items-center gap-2 mt-2 sm:hidden">
            <button
              type="button"
              onClick={selectAll}
              className="px-3 py-1.5 rounded-lg text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
            >
              全选
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="px-3 py-1.5 rounded-lg text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
            >
              清空
            </button>
            <span
              className={`ml-auto text-xs tabular-nums ${
                isOverLimit ? 'text-red-500 font-bold' : count > 0 ? 'text-primary font-medium' : 'text-gray-400 dark:text-gray-500'
              }`}
            >
              已选 {count}/{SLIDESHOW.MAX_PHOTOS}
            </span>
          </div>
        </div>

        {/* 桌面单行工具条(全选/清空/计数);移动端已在上方两行布局中呈现 */}
        <div className="hidden sm:flex items-center gap-2 px-4 pt-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={selectAll}
            className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600"
          >
            全选
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-600"
          >
            清空
          </button>
          <span
            className={`ml-auto text-sm tabular-nums ${
              isOverLimit ? 'text-red-500 font-bold' : count > 0 ? 'text-primary font-medium' : 'text-gray-400 dark:text-gray-500'
            }`}
          >
            已选 {count}/{SLIDESHOW.MAX_PHOTOS}
          </span>
        </div>

        {/* 提示行:鼠标操作说明仅桌面显示(触屏无用);时长预估全端显示 */}
        <div className="px-3 sm:px-4 py-2 bg-gray-50 dark:bg-gray-900/40 text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 flex flex-wrap gap-x-4 gap-y-0.5 shrink-0">
          <span className="hidden sm:inline">点击选择 · Ctrl+点击加减 · Shift+点击连选 · 按住拖动刷选</span>
          <span className="sm:ml-auto tabular-nums">
            将采用每张 <b className="text-gray-700 dark:text-gray-200">{perPhoto}</b> 秒 · 成片约{' '}
            <b className="text-gray-700 dark:text-gray-200">{fmtDur(duration)}</b>
          </span>
        </div>

        {/* 网格 */}
        <div id="picker-scroll" className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 relative">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {photos.map((p) => {
              const isVideo = p.type === 'video'
              const isSel = selected.has(p.id)
              const thumb = p.thumbnailPath || p.path
              return (
                <button
                  key={p.id}
                  type="button"
                  draggable={false}
                  onClick={(e) => handleItemClick(e, p)}
                  onMouseDown={(e) => handlePaintStart(e, p)}
                  onMouseEnter={() => handlePaintEnter(p)}
                  className={`relative aspect-[4/3] rounded-lg overflow-hidden group select-none touch-manipulation ${
                    isVideo ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
                  } ${isSel ? 'ring-2 ring-primary ring-offset-1 dark:ring-offset-gray-800' : 'ring-1 ring-gray-200 dark:ring-gray-700'}`}
                  title={isVideo ? '视频不参与幻灯片' : p.description || p.filename}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb}
                    alt={p.description || p.filename}
                    draggable={false}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                  {isVideo && (
                    <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <Film size={22} className="text-white drop-shadow" />
                    </span>
                  )}
                  {isSel && !isVideo && (
                    <span className="absolute top-1.5 right-1.5 pointer-events-none">
                      <CheckCircle size={20} className="text-primary fill-white dark:fill-gray-800 drop-shadow" />
                    </span>
                  )}
                  {!isSel && !isVideo && (
                    <span className="absolute top-1.5 right-1.5 pointer-events-none opacity-0 group-hover:opacity-70 transition-opacity">
                      <Circle size={18} className="text-white drop-shadow" />
                    </span>
                  )}
                  {count >= SLIDESHOW.MAX_PHOTOS && !isSel && !isVideo && (
                    <span className="absolute inset-0 bg-white/40 dark:bg-black/40 flex items-center justify-center pointer-events-none">
                      <Ban size={18} className="text-gray-500" />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* 底部:确认/取消 */}
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 ${
            bottomFade ? 'shadow-[0_-6px_12px_-8px_rgba(0,0,0,.15)]' : ''
          }`}
        >
          <p className="text-xs text-gray-500 dark:text-gray-400 hidden sm:block">
            {count === 0
              ? '请选择要进入视频的照片'
              : count > SLIDESHOW.MAX_PHOTOS
                ? `超出上限 ${SLIDESHOW.MAX_PHOTOS} 张,请取消部分选择`
                : '按当前浏览页的排序编排'}
          </p>
          <div className="flex gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              取消
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => onConfirm(selectable.filter((p) => selected.has(p.id)).map((p) => p.id))}
              className="px-5 py-2.5 rounded-lg text-sm font-medium bg-primary text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              开始导出{count > 0 ? `(${count} 张` : ''}
              {count > 0 && <span className="hidden sm:inline"> · 约 {fmtDur(duration)}</span>}
              {count > 0 ? ')' : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
