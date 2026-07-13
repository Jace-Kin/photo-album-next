# 修复响应式布局半行问题 Spec

## Why
当前代码中 `getMinHeight()` 函数计算了每行的最小高度，并应用到单元格上。这会导致单元格高度超出 Grid 分配的高度，从而出现半行。

## What Changes
- 移除 `getMinHeight` 函数
- 移除单元格的 `minHeight` 样式
- 让 Grid 的 `repeat(N, 1fr)` 完全自动分配行高

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 样式

## ADDED Requirements

### Requirement: 网格无半行
系统应确保网格在各种屏幕尺寸下都显示整数行。

#### Scenario: 网格行数
- **WHEN** 网格渲染时
- **THEN** 显示整数行，无半行

## Implementation Notes
- Grid 使用 `repeat(N, 1fr)` 会自动平均分配行高
- 单元格使用 `h-full` 继承 Grid 分配的高度
- 不需要额外的 minHeight
