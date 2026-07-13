# 瀑布流骨架屏随机高度比例功能 Spec

## Why
影集中照片和视频很多都是同比例的，导致瀑布流展示效果不佳。需要为瀑布流骨架屏增加随机高度比例功能，确保瀑布流展示效果。

## What Changes
- 为瀑布流骨架屏生成随机高度比例
- 随机比例范围在合理区间内（如 0.6 到 1.5）
- 保持视觉美观的同时增加多样性

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 照片卡片高度比例
  - `components/gallery/MasonryLayout.tsx` - 瀑布流布局组件

## ADDED Requirements

### Requirement: 随机高度比例
系统应为瀑布流骨架屏生成随机高度比例。

#### Scenario: 照片展示
- **WHEN** 展示照片时
- **THEN** 照片卡片具有随机的高度比例，确保瀑布流效果
