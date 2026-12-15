/**
 * 瀑布流/版式排版常量 —— 站内画廊与单文件 HTML 导出相册的唯一真源。
 *
 * 为什么单独抽一个非 client 模块:导出模板(lib/export/share-album.ts)要把这些
 * 表**转写成 JS 字面量**塞进生成的 HTML,以前是手工誊抄一份,站内一旦调整
 * 竖屏列数或间距,导出侧不会跟着变 —— 已经漂过一次(站内改成竖屏专用列数表,
 * 导出还在"竖屏减 1",于是手机竖屏从 2 列塌成 1 列)。两侧都从这里取,
 * 漂移就不可能再发生。
 *
 * 本模块不得 import React 或任何 'use client' 模块:服务端导出管线要直接引用它。
 */

export type LayoutBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl'

/** 横屏列数(与站内 useMasonryConfig 的基础表一致) */
export const MASONRY_LANDSCAPE_COLUMNS: Record<LayoutBreakpoint, number> = {
  xs: 2, sm: 2, md: 3, lg: 3, xl: 4, '2xl': 5, '3xl': 6,
}

/** 竖屏列数:独立成表,不按横屏"机械减 1"。
 * 手机竖屏 375 宽与 iPad 竖屏 768 宽差一倍,一条减法公式覆盖不了。 */
export const MASONRY_PORTRAIT_COLUMNS: Record<LayoutBreakpoint, number> = {
  xs: 2, sm: 2, md: 2, lg: 3, xl: 4, '2xl': 5, '3xl': 6,
}

/** 瀑布流卡间距(站内 useMasonryConfig 的口径:md 及以上统一 8) */
export const MASONRY_GAP: Record<LayoutBreakpoint, number> = {
  xs: 4, sm: 6, md: 8, lg: 8, xl: 8, '2xl': 8, '3xl': 8,
}

/** 各断点卡片基准高度(与 components/gallery/PhotoCard 的 CARD_BASE_HEIGHT 同源) */
export const CARD_BASE_HEIGHT: Record<LayoutBreakpoint, number> = {
  xs: 180, sm: 200, md: 240, lg: 280, xl: 300, '2xl': 320, '3xl': 350,
}

/** 各断点容器左右留白(与站内 SPACING_CONFIG.container 同源) */
export const SPACING_CONTAINER: Record<LayoutBreakpoint, number> = {
  xs: 12, sm: 16, md: 20, lg: 24, xl: 32, '2xl': 40, '3xl': 48,
}

/** 卡片高度的种子比例区间(与 PhotoCard 的 MIN/MAX_HEIGHT_RATIO 同源) */
export const MIN_HEIGHT_RATIO = 0.5
export const MAX_HEIGHT_RATIO = 2.0

/** 断点判定(按 min,与站内 useBreakpoint.getBreakpointFromWidth 同一组阈值) */
export function breakpointOf(width: number): LayoutBreakpoint {
  if (width >= 1536) return '3xl'
  if (width >= 1280) return '2xl'
  if (width >= 1024) return 'xl'
  if (width >= 768) return 'lg'
  if (width >= 640) return 'md'
  if (width >= 414) return 'sm'
  return 'xs'
}

/** 竖屏判定(与站内 getOrientation 同口径) */
export function isPortraitLayout(width: number, height: number): boolean {
  return height > width
}