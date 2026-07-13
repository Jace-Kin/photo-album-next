# 重新设计照片网格布局 Spec

## Why
当前照片网格存在以下问题：
1. 网格宽高比不合理，照片无法完整展示
2. 轮播时新照片叠加在旧照片上方，导致遮挡问题
3. `auto-rows-fr` 和 `aspect-square` 组合导致布局不稳定

## What Changes
- 移除 `aspect-square`，使用固定行高确保照片完整展示
- 优化轮播实现，使用单层 Image + CSS 过渡，避免遮挡
- 重新设计网格布局，确保宽高比合理

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements

### Requirement: 照片完整展示
照片 SHALL 在网格中完整展示，无裁剪或变形。

#### Scenario: 网格显示
- **WHEN** 用户查看欢迎文字区域
- **THEN** 每张照片完整显示在网格中
- **AND** 照片宽高比合理

### Requirement: 无遮挡轮播
轮播时 SHALL 不出现上层照片遮挡下层的情况。

#### Scenario: 轮播过渡
- **WHEN** 照片切换
- **THEN** 使用单层 Image 淡入淡出
- **AND** 不叠加多层 Image
- **AND** 过渡平滑自然

## Technical Implementation

### 布局方案
- 使用固定行高（如 `grid-rows-3`）替代 `auto-rows-fr`
- 移除 `aspect-square`，让照片自适应网格大小
- 使用 `object-cover` 确保照片填充网格

### 轮播方案
- 使用单层 Image，通过 CSS opacity 过渡实现淡入淡出
- 新照片在旧照片淡出后显示，避免叠加
