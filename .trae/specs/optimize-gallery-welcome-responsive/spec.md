# 优化影集浏览页欢迎文字和背景网格响应式布局 Spec

## Why
影集浏览页欢迎文字容器和背景网格容器需要完全适配响应式布局，小屏幕时适当减小高度，同时确保背景网格不出现半行照片，并保证两个容器大小一致。同时欢迎文字同步跟随容器也一起减少，确保欢迎文字可以完整显示。

## What Changes
- 优化 `useGridConfig` hook，确保容器高度是完整行数的整数倍
- 小屏幕时适当减小高度
- 确保欢迎文字容器和背景网格容器大小一致
- 欢迎文字同步跟随容器减小，确保完整显示

## Impact
- Affected code:
  - `lib/hooks/useResponsive.ts` - 网格配置
  - `components/welcome/PhotoCollageBackground.tsx` - 背景网格组件
  - `app/gallery/page.tsx` - 影集浏览页

## ADDED Requirements

### Requirement: 响应式布局
系统应确保欢迎文字容器和背景网格容器完全适配响应式布局。

#### Scenario: 小屏幕
- **WHEN** 屏幕尺寸较小时
- **THEN** 容器高度适当减小

### Requirement: 完整行数
系统应确保背景网格不出现半行照片。

#### Scenario: 高度计算
- **WHEN** 计算容器高度时
- **THEN** 容器高度是完整行数的整数倍

### Requirement: 容器大小一致
系统应确保欢迎文字容器和背景网格容器大小一致。

#### Scenario: 容器对齐
- **WHEN** 显示页面时
- **THEN** 欢迎文字容器和背景网格容器大小一致

### Requirement: 欢迎文字完整显示
系统应确保欢迎文字同步跟随容器减小，完整显示。

#### Scenario: 欢迎文字
- **WHEN** 容器高度减小时
- **THEN** 欢迎文字同步减小，完整显示
