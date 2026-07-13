# 优化照片轮播过渡逻辑 Spec

## Why
当前照片轮播逻辑存在以下问题：
1. opacity 过渡时序可能导致新图片未加载完成就开始淡出旧图片
2. 多个网格同时轮播，缺乏过渡感
3. 可能出现空白块

需要优化轮播逻辑，确保平滑过渡。

## What Changes
- 调整 opacity 过渡时序，新图片先加载再淡入
- 不同网格轮播错开时间，实现渐进式轮播效果
- 确保轮播过程中无空白块

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 平滑轮播过渡
系统应确保照片轮播过程平滑无空白。

#### Scenario: 新图片加载
- **WHEN** 轮播开始
- **THEN** 新图片应先加载完成再开始淡入

#### Scenario: 错开轮播时间
- **WHEN** 多个网格轮播
- **THEN** 应错开时间，避免同时轮播

#### Scenario: 无空白块
- **WHEN** 轮播过程中
- **THEN** 背景始终有图片显示，无空白区域

## Implementation Notes
- 使用交叉淡入淡出（cross-fade）技术
- 新图片叠加在旧图片上方，先加载再淡入
- 不同网格使用 setTimeout 错开轮播时间
- 确保旧图片在新图片完全显示前不消失
