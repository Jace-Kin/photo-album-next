# 影集性能优化 Spec

## Why
当前影集存在以下性能问题：
1. 图片未优化 - 使用原始图片，没有压缩或调整尺寸
2. 内存管理不足 - 没有及时释放不再需要的 DOM 元素和 JavaScript 对象
3. 缓存策略不完善 - 没有缓存清理机制
4. 没有性能监测 - 无法量化优化效果

## What Changes
- 实现图片懒加载和虚拟滚动
- 优化图片质量和尺寸（缩略图使用压缩版本）
- 悬浮窗模式展示原图
- 实现内存清理机制
- 优化缓存策略
- 添加性能监测工具

## Impact
- Affected code: 
  - `components/gallery/PhotoGrid.tsx` - 图片网格组件（使用压缩图）
  - `components/gallery/PhotoModal.tsx` - 图片预览组件（使用原图）
  - `lib/hooks/usePhotos.ts` - 图片加载 hook
  - `lib/utils/imageOptimizer.ts` - 新增图片优化工具
  - `lib/utils/memoryManager.ts` - 新增内存管理工具
  - `lib/utils/cacheManager.ts` - 新增缓存管理工具

## ADDED Requirements

### Requirement: 图片懒加载
系统应实现图片懒加载，只加载可视区域内的图片。

#### Scenario: 懒加载
- **WHEN** 用户滚动页面时
- **THEN** 只加载可视区域内的图片

### Requirement: 图片优化（缩略图）
系统应优化缩略图的质量和尺寸，减少内存占用。

#### Scenario: 缩略图优化
- **WHEN** 在网格中显示图片时
- **THEN** 使用压缩后的缩略图

### Requirement: 悬浮窗显示原图
系统应在悬浮窗模式展示原图，确保最佳观看体验。

#### Scenario: 悬浮窗原图
- **WHEN** 用户在悬浮窗中查看图片时
- **THEN** 显示原始高清图片

### Requirement: 内存清理
系统应及时释放不再需要的内存。

#### Scenario: 内存清理
- **WHEN** 图片不可见时
- **THEN** 释放相关内存

### Requirement: 缓存管理
系统应实现合理的缓存策略和自动清理机制。

#### Scenario: 缓存管理
- **WHEN** 缓存空间过大时
- **THEN** 自动清理旧缓存

### Requirement: 性能监测
系统应提供性能监测工具，量化优化效果。

#### Scenario: 性能监测
- **WHEN** 需要分析性能时
- **THEN** 提供内存占用和缓存空间数据

## Implementation Notes
- 使用 Intersection Observer 实现懒加载
- 使用 Canvas API 压缩图片生成缩略图
- 缩略图用于网格展示，原图用于悬浮窗
- 使用 WeakMap 存储图片缓存
- 使用 requestIdleCallback 清理内存
- 使用 Performance API 监测性能
