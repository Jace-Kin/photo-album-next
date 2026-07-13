# 修复 setState 渲染阶段调用错误 Spec

## Why
在 `BannerSlider` 组件中，`onIndexChange` 回调被放在 `setCurrentIndex` 的回调函数内部调用，这会在 React 渲染阶段触发父组件状态更新，导致 "Cannot update a component while rendering a different component" 错误。

## What Changes
- 将 `onIndexChange` 调用从 `setCurrentIndex` 回调中移出
- 使用 `useEffect` 监听 `currentIndex` 变化来触发 `onIndexChange`

## Impact
- Affected specs: 欢迎页面功能
- Affected code: `components/welcome/BannerSlider.tsx`

## Technical Analysis

**问题代码：**
```typescript
const timer = setInterval(() => {
  setCurrentIndex((prev) => {
    const newIndex = (prev + 1) % mediaItems.length
    // 错误：在 setState 回调中调用 onIndexChange
    if (newMedia && onIndexChangeRef.current) {
      onIndexChangeRef.current(newIndex, mediaElement, newMedia.type)
    }
    return newIndex
  })
}, interval)
```

**修复方案：**
1. 在 `setInterval` 中只更新 `currentIndex` 状态
2. 使用 `useEffect` 监听 `currentIndex` 变化
3. 在 `useEffect` 中调用 `onIndexChange`（这是安全的，因为 useEffect 在渲染之后执行）

```typescript
useEffect(() => {
  if (mediaItems.length === 0) return

  const timer = setInterval(() => {
    setCurrentIndex((prev) => (prev + 1) % mediaItems.length)
  }, interval)

  return () => clearInterval(timer)
}, [mediaItems.length, interval])

useEffect(() => {
  const currentMedia = mediaItems[currentIndex]
  if (currentMedia && onIndexChange) {
    const mediaElement = mediaRefs.current.get(currentMedia.src) || null
    onIndexChange(currentIndex, mediaElement, currentMedia.type)
  }
}, [currentIndex, mediaItems, onIndexChange])
```
