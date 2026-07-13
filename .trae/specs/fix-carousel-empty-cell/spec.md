# 修复网格轮播时空白问题 Spec

## Why
轮播时有的网格里没有照片，可能是因为：
1. currentPhoto 变成 opacity-0 后，nextPhoto 还没有完全加载
2. 或者轮播逻辑有竞态条件

## What Changes
- 修改轮播逻辑，确保 nextPhoto 加载完成后才隐藏 currentPhoto
- 添加加载失败的处理

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 轮播逻辑

## ADDED Requirements

### Requirement: 轮播无空白
系统应确保轮播时网格始终有照片显示。

#### Scenario: 轮播过渡
- **WHEN** 轮播发生时
- **THEN** nextPhoto 加载完成后才隐藏 currentPhoto，不会出现空白

## Implementation Notes
- 确保 `isTransitioning` 只在 nextPhoto 加载完成后才设为 true
- 或者修改 opacity 逻辑，确保不会同时隐藏两张图片
