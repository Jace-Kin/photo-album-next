'use client'

import type { CSSProperties } from 'react'

interface DynamicColorTitleProps {
  text: string
  as?: 'h1' | 'h2' | 'p'
  className?: string
  fontSize?: string
  fontFamily?: string
  fullWidth?: boolean
  fullScreen?: boolean
  allowWrap?: boolean
  lineSpacing?: number
}

export default function DynamicColorTitle({
  text,
  as = 'h1',
  className = '',
  fontSize = '48px',
  fontFamily = 'Gilroy, sans-serif',
  fullWidth = false,
  fullScreen = false,
  allowWrap = false,
  lineSpacing,
}: DynamicColorTitleProps) {
  const TagName = as

  // 标题反色改为浏览器原生 mix-blend-mode: difference 合成：
  // 白色文字 => 屏幕像素 = |255 - 真实可见背景像素| = 逐像素精确反色。由合成器对
  // “实际渲染的背景”（含轮播淡入淡出混合、bg-black/30 + bg-gradient-welcome 覆盖、
  // 任意响应式断点、DPR）实时合成，从根本上消除手动 canvas 采样/两套坐标系偏移导致的错位，
  // 也不再产生 SSR/客户端 hydration mismatch。
  const style: CSSProperties = {
    width: fullScreen ? '100vw' : fullWidth ? '100%' : 'auto',
    margin: 0,
    textAlign: 'center',
    fontSize,
    fontFamily,
    color: '#ffffff',
    mixBlendMode: 'difference',
    whiteSpace: allowWrap ? 'normal' : 'nowrap',
    overflowWrap: allowWrap ? 'anywhere' : 'normal',
    wordBreak: allowWrap ? 'break-word' : 'normal',
    lineHeight: allowWrap
      ? typeof lineSpacing === 'number' && lineSpacing >= 0
        ? 1.1
        : 1.15
      : undefined,
    pointerEvents: 'none',
  }

  return (
    <TagName className={className} style={style}>
      {text}
    </TagName>
  )
}
