# 优化照片网格轮播视觉效果 Spec

## Why
当前照片网格轮播存在以下问题：
1. 轮播过程中部分网格被半遮挡
2. 过渡动画不够平滑自然
3. 多个 setTimeout 可能导致状态更新冲突

## What Changes
- 使用 CSS 过渡替代 opacity 状态切换，实现更平滑的动画
- 使用交叉淡入淡出（cross-fade）效果，避免遮挡问题
- 优化轮播逻辑，确保状态更新有序
- 添加过渡动画时长控制

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements

### Requirement: 无遮挡轮播
轮播过程中所有网格 SHALL 保持完整可见，无任何部分被遮挡。

#### Scenario: 轮播进行中
- **WHEN** 照片切换时
- **THEN** 新旧照片平滑过渡
- **AND** 不影响其他网格的可见性

### Requirement: 平滑过渡动画
轮播过渡 SHALL 平滑自然，无卡顿或跳跃。

#### Scenario: 过渡动画
- **WHEN** 照片切换
- **THEN** 使用淡入淡出效果
- **AND** 过渡时长适中（300-500ms）
- **AND** 动画流畅连贯

### Requirement: 布局稳定性
轮播 SHALL 不影响整体页面布局稳定性。

#### Scenario: 布局保持
- **WHEN** 轮播进行
- **THEN** 网格排列整齐
- **AND** 响应式布局正常
