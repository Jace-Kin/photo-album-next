# 优化补色算法考虑遮罩层影响 Spec

## Why
当前补色算法直接对原始背景图片像素进行补色计算（`255 - r, 255 - g, 255 - b`），但用户实际看到的是背景图片叠加了半透明黑色遮罩后的效果。因此补色应该基于遮罩叠加后的颜色来计算，才能达到真正的视觉补色效果。同时，遮罩不透明度需要支持动态调整，补色算法应同步响应。

## What Changes
- 修改 `DynamicColorTitle` 组件，添加遮罩参数 props
- 修改补色计算算法，考虑遮罩叠加效果
- 在 `page.tsx` 中传递遮罩参数

## Impact
- Affected specs: 欢迎页面视觉效果
- Affected code: 
  - `components/welcome/DynamicColorTitle.tsx`
  - `components/welcome/BannerSlider.tsx`
  - `app/page.tsx`

## Technical Analysis

**当前遮罩层结构：**
1. `BannerSlider.tsx`: `<div className="absolute inset-0 bg-black/30" />` - 30% 黑色遮罩
2. `page.tsx`: `<div className="absolute inset-0 bg-gradient-welcome z-10" />` - 渐变遮罩 (60%→40%→80%)

**简化方案：**
移除 `BannerSlider` 中的固定遮罩，统一使用 `page.tsx` 中的渐变遮罩，并将遮罩参数传递给 `DynamicColorTitle`。

**补色算法：**
```
遮罩叠加后的颜色 = 原图颜色 * (1 - overlayOpacity) + 遮罩颜色 * overlayOpacity
对于黑色遮罩 (0, 0, 0)：
r' = r * (1 - overlayOpacity)
g' = g * (1 - overlayOpacity)  
b' = b * (1 - overlayOpacity)

补色 = 255 - r', 255 - g', 255 - b'
```

## ADDED Requirements

### Requirement: 补色算法支持动态遮罩参数
系统 SHALL 支持通过 props 配置遮罩不透明度，并在遮罩参数变化时同步更新补色效果。

#### Scenario: 遮罩参数动态调整
- **WHEN** 用户调整遮罩不透明度参数
- **THEN** 补色效果应同步更新
- **AND** 补色基于新的遮罩叠加效果计算

### Requirement: 渐变遮罩支持
系统 SHALL 支持渐变遮罩的补色计算。

#### Scenario: 渐变遮罩下的补色
- **WHEN** 使用渐变遮罩（不同区域不同不透明度）
- **THEN** 补色应基于对应位置的遮罩不透明度计算
- **AND** 文字各部分的补色与所在位置的背景匹配

## Implementation Details

### 1. DynamicColorTitle Props 扩展
```typescript
interface DynamicColorTitleProps {
  // ... 现有 props
  overlayOpacity?: number  // 遮罩不透明度 (0-1)，默认 0.3
  overlayColor?: { r: number; g: number; b: number }  // 遮罩颜色，默认黑色 {r:0, g:0, b:0}
}
```

### 2. 补色计算修改
```typescript
const effectiveOpacity = overlayOpacity ?? 0.3
const oc = overlayColor ?? { r: 0, g: 0, b: 0 }

// 计算遮罩叠加后的颜色
const effectiveR = r * (1 - effectiveOpacity) + oc.r * effectiveOpacity
const effectiveG = g * (1 - effectiveOpacity) + oc.g * effectiveOpacity
const effectiveB = b * (1 - effectiveOpacity) + oc.b * effectiveOpacity

// 计算补色
textPixels[textIndex] = Math.round(255 - effectiveR)
textPixels[textIndex + 1] = Math.round(255 - effectiveG)
textPixels[textIndex + 2] = Math.round(255 - effectiveB)
```

### 3. 支持渐变遮罩（可选增强）
对于渐变遮罩，可以根据文字像素的 Y 坐标位置计算对应的不透明度：
```typescript
// 渐变遮罩: 顶部 60% → 中间 40% → 底部 80%
const gradientOpacity = calculateGradientOpacity(y / canvasHeight, gradientStops)
```
