# 修复瀑布流布局显示问题 Spec

## Why
用户反馈影集浏览页正文照片视频的瀑布流骨架屏被改成了多行多列布局，而不是真正的瀑布流效果。

## What Changes
- 调查瀑布流布局问题原因
- 确保瀑布流布局正确显示
- 验证图片高度随机化逻辑

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局组件
  - `components/gallery/MasonryLayout.tsx` - 备用瀑布流组件

## ADDED Requirements

### Requirement: 瀑布流布局正确显示
系统 SHALL 正确显示瀑布流布局。

#### Scenario: 瀑布流布局
- **WHEN** 用户浏览影集页面
- **THEN** 照片以瀑布流形式显示（每列高度不同）
- **AND** 照片按最短列优先分配

#### Scenario: 图片高度随机化
- **WHEN** 图片没有实际宽高比时
- **THEN** 使用随机高度比例
- **AND** 确保视觉多样性

## Investigation Notes

### 当前实现分析
1. `PhotoGrid.tsx` 使用 `useMasonryDistribution` 分配照片到不同列
2. 图片使用 `aspectRatio` CSS 属性保持比例
3. `getRandomHeightRatio` 返回 0.6-1.5 之间的随机值

### 可能的问题
1. CSS `aspectRatio` 属性可能不被正确应用
2. `displayHeight` 计算可能有问题
3. flex 布局可能导致列高度相同

### 解决方案
1. 检查 CSS aspectRatio 是否正确应用
2. 确保每列的图片有不同的高度
3. 可能需要使用绝对定位来确保瀑布流效果
