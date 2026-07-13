# 优化瀑布流骨架屏布局和加载速度 Spec

## Why
用户需要：
1. 取消影集浏览页瀑布流骨架屏容器的左右内边界
2. 优化从影集首页进入影集浏览页之后瀑布流骨架屏的加载速度

## What Changes
- 移除瀑布流骨架屏容器的左右内边界（padding）
- 优化图片加载逻辑，提升加载速度

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 布局和加载逻辑

## ADDED Requirements

### Requirement: 取消左右内边界
系统应取消瀑布流骨架屏容器的左右内边界。

#### Scenario: 布局
- **WHEN** 显示瀑布流骨架屏时
- **THEN** 容器没有左右内边界

### Requirement: 优化加载速度
系统应优化瀑布流骨架屏的加载速度。

#### Scenario: 加载
- **WHEN** 从影集首页进入影集浏览页时
- **THEN** 瀑布流骨架屏快速加载显示
