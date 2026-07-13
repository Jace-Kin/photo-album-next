# 优化悬浮窗照片展示机制（细粒度多容器系统）Spec

## Why
当前问题：
1. 所有照片共用单一容器结构
2. 容器尺寸和布局策略不区分照片比例
3. 无法根据照片比例优化展示效果

## What Changes
- 创建细粒度的多容器系统，- 根据照片实际宽高比动态计算最佳容器尺寸
- 为不同宽高比范围创建优化的容器配置
- 重构悬浮窗渲染逻辑，根据照片元数据自动选择对应容器

## Impact
- Affected code: 
  - `components/gallery/PhotoModal.tsx` - 重构为多容器系统
  - `lib/utils/photoContainer.ts` - 新增容器配置工具

## ADDED Requirements

### Requirement: 基于照片实际宽高比的容器计算
系统应根据照片实际宽高比动态计算最佳容器尺寸。

#### Scenario: 照片展示
- **WHEN** 加载照片时
- **THEN** 根据宽高比计算最佳容器尺寸

### Requirement: 细粒度容器配置
系统应为不同宽高比范围提供优化的容器配置。

#### Scenario: 宨态容器
- **WHEN** 照片宽高比变化时
- **THEN** 容器尺寸动态调整

### Requirement: 无负面影响
系统应确保重构不影响现有功能。

#### Scenario: 功能保持
- **WHEN** 使用悬浮窗时
- **THEN** 所有现有功能正常工作

## Implementation Notes

### 细粒度容器配置策略

不再使用简单的三种分类（横向/纵向/正方形），而是根据照片的实际宽高比动态计算最佳容器尺寸：

```typescript
interface ContainerConfig {
  maxWidth: string      // 最大宽度 (如 'max-w-2xl', 'max-w-4xl', 'max-w-6xl')
  maxHeight: string     // 最大高度 (如 'max-h-[70vh]', 'max-h-[80vh]', 'max-h-[90vh]')
  objectFit: 'contain' | 'cover' | 'fill'
}

// 根据宽高比计算最佳容器配置
function calculateContainerConfig(width: number, height: number): ContainerConfig {
  const aspectRatio = width / height
  
  // 超宽照片 (宽高比 > 2)
  if (aspectRatio > 2) {
    return {
      maxWidth: 'max-w-7xl',
      maxHeight: 'max-h-[60vh]',
      objectFit: 'contain'
    }
  }
  // 宽照片 (宽高比 1.5-2)
  if (aspectRatio > 1.5) {
    return {
      maxWidth: 'max-w-6xl',
      maxHeight: 'max-h-[70vh]',
      objectFit: 'contain'
    }
  }
  // 标准横向 (宽高比 1.2-1.5)
  if (aspectRatio > 1.2) {
    return {
      maxWidth: 'max-w-5xl',
      maxHeight: 'max-h-[75vh]',
      objectFit: 'contain'
    }
  }
  // 正方形 (宽高比 0.9-1.2)
  if (aspectRatio > 0.9) {
    return {
      maxWidth: 'max-w-4xl',
      maxHeight: 'max-h-[80vh]',
      objectFit: 'contain'
    }
  }
  // 标准纵向 (宽高比 0.75-0.9)
  if (aspectRatio > 0.75) {
    return {
      maxWidth: 'max-w-3xl',
      maxHeight: 'max-h-[85vh]',
      objectFit: 'contain'
    }
  }
  // 窄照片 (宽高比 0.5-0.75)
  if (aspectRatio > 0.5) {
    return {
      maxWidth: 'max-w-2xl',
      maxHeight: 'max-h-[90vh]',
      objectFit: 'contain'
    }
  }
  // 超窄照片 (宽高比 < 0.5)
  return {
    maxWidth: 'max-w-xl',
    maxHeight: 'max-h-[95vh]',
    objectFit: 'contain'
  }
}
```

### 可配置接口
```typescript
interface ContainerConfigOptions {
  aspectRatioThresholds?: number[]  // 宽高比阈值
  maxWidthValues?: string[]      // 对应的最大宽度
  maxHeightValues?: string[]     // 对应的最大高度
}

const defaultOptions: ContainerConfigOptions = {
  aspectRatioThresholds: [2, 1.5, 1.2, 0.9, 0.75, 0.5],
  maxWidthValues: ['max-w-7xl', 'max-w-6xl', 'max-w-5xl', 'max-w-4xl', 'max-w-3xl', 'max-w-2xl', 'max-w-xl'],
  maxHeightValues: ['max-h-[60vh]', 'max-h-[70vh]', 'max-h-[75vh]', 'max-h-[80vh]', 'max-h-[85vh]', 'max-h-[90vh]', 'max-h-[95vh]']
}
```
