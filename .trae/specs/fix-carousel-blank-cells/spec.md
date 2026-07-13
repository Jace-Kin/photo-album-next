# 优化轮播连续性确保无空白块 Spec

## Why
当前背景照片网格在轮播过程中可能出现空白块，影响视觉体验。需要确保整个背景范围内所有网格始终有照片展示，轮播过程中不出现空白区域。

## What Changes
- 分析并修复轮播过程中出现空白块的原因
- 确保过渡期间新照片已加载完成再开始淡入
- 优化轮播逻辑，确保所有网格始终有照片展示

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 轮播无空白
系统应确保轮播过程中所有网格始终有照片展示。

#### Scenario: 轮播过渡期间
- **WHEN** 照片进行轮播过渡
- **THEN** 新照片应在旧照片淡出前已完全加载并显示

#### Scenario: 初始化阶段
- **WHEN** 组件首次加载
- **THEN** 所有网格应立即显示照片，无空白等待

## Implementation Notes
- 检查当前轮播逻辑中的过渡时序
- 确保新照片在旧照片淡出前已准备好
- 可能需要调整 opacity 过渡逻辑，使用交叉淡入淡出而非先淡出后淡入
