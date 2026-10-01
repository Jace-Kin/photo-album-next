// 照片弹层手势协议(从 PhotoModal 抽出,纯逻辑可单测):
// 阈值分档 + 主轴判定。行为契约:
// - 阈值按屏宽分档:小屏(竖屏单手位移小)用低阈值
// - 主轴判定:absY>=absX 垂直主轴才判下滑关闭,absX>absY 水平主轴才判切换,
//   避免斜滑"既误关又误切"
// - 未过阈值不触发任何动作(保持当前)
export interface SwipeThresholds {
  swipe: number
  close: number
}

export function swipeThresholds(width: number): SwipeThresholds {
  return width < 640
    ? { swipe: 40, close: 80 }
    : { swipe: 56, close: 120 }
}

export type SwipeAction = 'close' | 'prev' | 'next' | null

/** 位移 + 阈值 → 触发的动作(纯判定,无副作用)。 */
export function resolveSwipeAction(
  deltaX: number,
  deltaY: number,
  thresholds: SwipeThresholds,
): SwipeAction {
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)
  if (absY >= absX && deltaY > thresholds.close) return 'close'
  if (absX > absY && absX > thresholds.swipe) return deltaX > 0 ? 'prev' : 'next'
  return null
}

/** 起手抖动死区:位移过小不更新(防误触发的视觉位移)。 */
export const SWIPE_DEAD_ZONE = 8