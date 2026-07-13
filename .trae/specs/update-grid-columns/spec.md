# 修改照片网格列数 Spec

## Why
用户希望将影集浏览页欢迎文字背景照片网格的列数从8改为10，以提供更细粒度的布局控制。

## What Changes
- 将网格列数从8改为10
- 更新相关常量和配置

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 网格列数调整
系统应将照片网格列数从8改为10。

#### Scenario: 网格布局
- **WHEN** 组件渲染时
- **THEN** 网格应使用10列布局

## Implementation Notes
- 修改 `GRID_COLUMNS` 常量从8改为10
- 确保网格布局正常工作
