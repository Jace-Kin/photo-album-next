# 优化轮播照片选择策略 Spec

## Why
当前背景照片轮播时随机选择照片，可能导致某些照片被频繁轮播展示，而其他照片很少被展示。需要优化轮播选择策略，优先展示未轮播过的照片，确保所有照片都有机会被展示。

## What Changes
- 记录已轮播过的照片索引
- 轮播时优先从未轮播过的照片中选择
- 当所有照片都已轮播过后，重置记录并重新开始

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 优先展示未轮播照片
系统应在轮播时优先选择未展示过的照片。

#### Scenario: 存在未轮播照片
- **WHEN** 轮播触发时存在未轮播过的照片
- **THEN** 系统应从这些照片中随机选择一张进行展示

#### Scenario: 所有照片已轮播
- **WHEN** 所有照片都已被轮播过
- **THEN** 系统应重置轮播记录，重新开始

## Implementation Notes
- 使用 Set 或数组记录已轮播的照片索引
- 轮播时从未轮播集合中随机选择
- 当未轮播集合为空时，重置为全部照片索引
