'use client'

import { useCallback, useEffect, type RefObject } from 'react'

// 照片弹层的键盘协议(从 PhotoModal 抽出的自包含 hook):
// Escape 关闭 / 左右方向键切照片 / 空格切换自动播放 / Tab 在弹层内循环(焦点陷阱)。
// 挂载即注册 window keydown、锁定背景滚动,并把焦点移入弹层容器。
interface UseModalKeyboardOptions {
  contentRef: RefObject<HTMLElement | null>
  isClosing: boolean
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onAutoPlayToggle: () => void
}

export function useModalKeyboard({
  contentRef,
  isClosing,
  onClose,
  onPrev,
  onNext,
  onAutoPlayToggle,
}: UseModalKeyboardOptions): void {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (isClosing) return

      // Escape 不在此处理:层级关闭优先级(上传/导出/灯箱/分享/音乐)由 GalleryClient
      // 的 useKeyboard 统一负责,避免两处都关导致最上层之外的面板被误关
      switch (e.key) {
        case 'ArrowLeft':
          onPrev()
          break
        case 'ArrowRight':
          onNext()
          break
        case ' ':
          e.preventDefault()
          onAutoPlayToggle()
          break
        case 'Tab': {
          // 焦点陷阱:模态打开期间 Tab 循环限定在弹层内,防止焦点逃出到背景页面
          const root = contentRef.current
          if (!root) break
          const focusables = Array.from(
            root.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.offsetParent !== null)
          if (focusables.length === 0) {
            e.preventDefault()
            break
          }
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          const active = document.activeElement as HTMLElement | null
          if (e.shiftKey) {
            if (active === first || !root.contains(active)) {
              e.preventDefault()
              last.focus()
            }
          } else if (active === last || !root.contains(active)) {
            e.preventDefault()
            first.focus()
          }
          break
        }
      }
    },
    // onClose 保留在 props 里供层级关闭(GalleryClient)使用,但本 hook 的键盘
    // 处理不再引用它(Escape 已移交层级关闭链),故不入依赖数组
    [contentRef, isClosing, onPrev, onNext, onAutoPlayToggle],
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    // 打开时把焦点移入弹层,键盘用户从弹层内开始 Tab;关闭后由浏览器焦点自然回落
    contentRef.current?.focus()

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [handleKeyDown, contentRef])
}
