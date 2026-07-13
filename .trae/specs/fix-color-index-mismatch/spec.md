# 修复补色与背景图片索引不匹配问题 Spec

## Why
影集首页主副标题的补色效果显示的不是当前背景照片的补色，而是其他照片的补色。这是因为 `onIndexChange` 回调触发时，`currentIndex` 状态还未更新，导致 `getCurrentMediaElement()` 返回了错误的图片元素。

## What Changes
- 修改 `BannerSlider` 组件，在 `onIndexChange` 回调中传递新的媒体元素引用
- 确保补色效果始终对应当前显示的背景图片

## Impact
- Affected specs: 欢迎页面视觉体验
- Affected code: 
  - `components/welcome/BannerSlider.tsx`
  - `app/page.tsx`

## ADDED Requirements

### Requirement: 补色与背景图片精确匹配
系统 SHALL 确保补色效果始终对应当前显示的背景图片。

#### Scenario: 背景图片切换时补色匹配
- **WHEN** 背景轮播图片切换到新图片
- **THEN** 补色效果必须基于新图片计算
- **AND** 不应出现补色与背景图片不匹配的情况

## Technical Analysis

**当前问题代码流程：**
```
1. setInterval 触发
2. setCurrentIndex((prev) => { newIndex = (prev + 1) % length }) 
3. onIndexChange(newIndex) 被调用
4. page.tsx 中 handleIndexChange 调用 getCurrentMediaElement()
5. getCurrentMediaElement() 使用 currentIndex（还是旧值！）
6. 返回旧图片元素 → 补色错误
```

**解决方案：**
修改 `onIndexChange` 回调签名，直接传递新的媒体元素：
```typescript
interface BannerSliderProps {
  onIndexChange?: (index: number, mediaElement: HTMLImageElement | HTMLVideoElement | null, mediaType: 'image' | 'video') => void
}
```

这样 `BannerSlider` 可以在调用 `onIndexChange` 时直接传递正确的媒体元素引用，而不依赖 React 状态更新。
