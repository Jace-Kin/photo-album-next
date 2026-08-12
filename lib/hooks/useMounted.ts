'use client'

// SSR-safe mounted 检测:标准 useSyncExternalStore 模式。
// hydration 前 getServerSnapshot 返回 false(client 同步),hydration 后 React
// 检测 snapshot 变化自动 rerender 返回 true。无 useEffect/useState 同步
// setState,消除 react-hooks/set-state-in-effect 警告与 cascading render。
// 复用点:ThemeProvider、TypingAnimation、useLayoutConfig 的 mounted 状态。
import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}
const getClientSnapshot = () => true
const getServerSnapshot = () => false

export function useMounted(): boolean {
  return useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot)
}