# 优化轮播间隔和闪烁问题 Spec

## Why
当前照片轮播间隔太长（3秒），且轮播时照片仍有闪烁问题，需要进一步优化。用户要求将轮播间隔缩短至1秒，并增加每次轮播的网格数量。

## What Changes
- 缩短轮播间隔时间至1秒
- 增加每次轮播的网格数量
- 优化过渡动画，彻底消除闪烁

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 更快的轮播和无闪烁过渡
系统应提供更快的轮播间隔和平滑无闪烁的过渡效果。

#### Scenario: 轮播间隔
- **WHEN** 照片轮播
- **THEN** 轮播间隔应为 1 秒

#### Scenario: 多网格轮播
- **WHEN** 轮播触发
- **THEN** 应同时轮播多个网格

#### Scenario: 无闪烁过渡
- **WHEN** 照片轮播过渡
- **THEN** 应无闪烁，过渡平滑自然

## Implementation Notes
- 将 CAROUSEL_INTERVAL 从 3000ms 改为 1000ms
- 每次轮播时随机选择多个网格进行更新
- 确保过渡动画平滑无闪烁
