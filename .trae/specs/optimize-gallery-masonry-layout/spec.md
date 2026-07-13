# 影集浏览页瀑布流布局优化 Spec

## Why
用户需要优化影集浏览页的布局效果，将正文照片展示改为瀑布流骨架屏，同时确保欢迎文字背景网格与正文骨架屏有对齐关系。

## What Changes
- 将 PhotoGrid 组件改为瀑布流布局（Masonry Layout）
- 大分辨率时5列，响应式布局时适当减少列数
- PhotoCollageBackground 的列数保持为正文骨架屏的2倍
- 确保两个容器宽度一致，网格之间有对齐关系
- 保留懒加载和虚拟滚动功能
- 瀑布流按每张照片或视频的原比例展示

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 改为瀑布流布局
  - `components/welcome/PhotoCollageBackground.tsx` - 列数调整为正文骨架屏的2倍
  - `lib/hooks/useGridConfig.ts` - 可能需要调整网格配置

## ADDED Requirements

### Requirement: 瀑布流布局
系统应将正文照片展示改为瀑布流布局。

#### Scenario: 大分辨率
- **WHEN** 屏幕宽度较大时
- **THEN** 显示5列瀑布流

#### Scenario: 响应式布局
- **WHEN** 屏幕宽度较小时
- **THEN** 适当减少列数

### Requirement: 背景网格列数
系统应确保欢迎文字背景网格的列数为正文骨架屏的2倍。

#### Scenario: 列数关系
- **WHEN** 正文骨架屏为N列时
- **THEN** 背景网格为2N列

### Requirement: 容器宽度一致
系统应确保正文瀑布流骨架屏的容器宽度和欢迎文字背景网格容器宽度一致。

#### Scenario: 容器对齐
- **WHEN** 页面渲染时
- **THEN** 两个容器宽度一致，网格之间有对齐关系

### Requirement: 保留性能优化功能
系统应保留懒加载和虚拟滚动功能。

#### Scenario: 性能优化
- **WHEN** 页面加载时
- **THEN** 使用懒加载和虚拟滚动优化性能

### Requirement: 原比例展示
系统应按每张照片或视频的原比例进行展示。

#### Scenario: 图片展示
- **WHEN** 展示照片或视频时
- **THEN** 按原比例展示
