# 优化欢迎文字动画和背景轮播效果 Spec

## Why
当前欢迎文字打字动画速度较慢，背景网格照片轮播间隔较长，需要优化以提升用户体验和视觉效果。

## What Changes
- 加快打字动画速度
- 缩短背景网格照片轮播间隔
- 确保不同网格轮播时间错开，增强视觉效果

## Impact
- Affected code: 
  - `lib/constants.ts` - TYPING_SPEED 常量
  - `components/welcome/PhotoCollageBackground.tsx` - CAROUSEL_INTERVAL, STAGGER_DELAY 常量

## ADDED Requirements

### Requirement: 打字动画速度优化
系统应加快欢迎文字的打字动画速度。

#### Scenario: 打字速度调整
- **WHEN** 用户进入影集浏览页
- **THEN** 欢迎文字以更快的速度逐字显示

### Requirement: 轮播间隔优化
系统应缩短背景网格照片的轮播间隔。

#### Scenario: 轮播间隔缩短
- **WHEN** 背景网格照片进行轮播
- **THEN** 轮播间隔更短，展示更流畅

### Requirement: 错开轮播时间
系统应确保不同网格参与轮播的时间错开。

#### Scenario: 错开轮播
- **WHEN** 多个网格同时参与轮播
- **THEN** 各网格的轮播时间错开，避免同时切换

## Implementation Notes
- TYPING_SPEED 从 180ms 调整为 80-100ms
- CAROUSEL_INTERVAL 从 1000ms 调整为 600-800ms
- STAGGER_DELAY 保持或适当调整，确保错开效果
- CELLS_PER_CAROUSEL 可适当增加，让更多网格参与轮播
