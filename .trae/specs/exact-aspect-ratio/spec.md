# 确保悬浮窗容器与照片比例精确匹配 Spec

## Why
当前问题：
1. 容器使用固定的 maxWidth 和 maxHeight 类，基于宽高比范围的预设值
2. 容器尺寸不是根据照片实际比例精确计算
3. 没有考虑视频的情况

## What Changes
- 容器尺寸根据照片实际宽高比精确计算
- 使用 CSS aspect-ratio 属性确保容器比例与照片一致
- 支持视频类型
- 确保照片和视频不被裁剪

## Impact
- Affected code: 
  - `lib/utils/photoContainer.ts` - 重构容器计算逻辑
  - `components/gallery/PhotoModal.tsx` - 应用精确比例

## ADDED Requirements

### Requirement: 容器比例精确匹配
系统应确保容器尺寸与照片实际比例精确匹配。

#### Scenario: 容器比例
- **WHEN** 显示照片时
- **THEN** 容器比例与照片实际比例一致

### Requirement: 照片不被裁剪
系统应确保照片不被裁剪。

#### Scenario: 照片显示
- **WHEN** 显示照片时
- **THEN** 照片完整显示，无裁剪

### Requirement: 视频支持
系统应支持视频类型。

#### Scenario: 视频显示
- **WHEN** 显示视频时
- **THEN** 容器比例与视频实际比例一致

## Implementation Notes

### 精确比例计算
```typescript
interface ContainerConfig {
  aspectRatio: number      // 精确宽高比
  maxWidth: string         // 最大宽度限制
  maxHeight: string        // 最大高度限制
  style: React.CSSProperties  // 内联样式
}

function calculateContainerConfig(width: number, height: number): ContainerConfig {
  const aspectRatio = width / height
  
  // 根据宽高比计算最大尺寸
  // 确保容器不会超出屏幕
  const maxContainerWidth = window.innerWidth * 0.9
  const maxContainerHeight = window.innerHeight * 0.9
  
  let containerWidth: number
  let containerHeight: number
  
  if (aspectRatio > maxContainerWidth / maxContainerHeight) {
    // 宽照片：以宽度为基准
    containerWidth = maxContainerWidth
    containerHeight = maxContainerWidth / aspectRatio
  } else {
    // 高照片：以高度为基准
    containerHeight = maxContainerHeight
    containerWidth = maxContainerHeight * aspectRatio
  }
  
  return {
    aspectRatio,
    maxWidth: `${containerWidth}px`,
    maxHeight: `${containerHeight}px`,
    style: {
      aspectRatio: `${width} / ${height}`,
      maxWidth: `${containerWidth}px`,
      maxHeight: `${containerHeight}px`
    }
  }
}
```

### CSS aspect-ratio 属性
```css
.modal-photo-container {
  aspect-ratio: var(--photo-aspect-ratio);
  max-width: 90vw;
  max-height: 90vh;
}
```
