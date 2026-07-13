# 彻底修复 Image fill 高度为 0 警告 Spec

## Why
Image fill 高度为 0 的警告仍然存在。问题的根源是 CSS Grid 单元格的高度在初始渲染时可能为 0，需要彻底重构高度传递逻辑。

## What Changes
- 为网格单元格添加 `min-h-0` 类确保高度传递
- 或者使用 `aspect-ratio` 确保单元格有固定比例

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 网格单元格样式

## ADDED Requirements

### Requirement: 单元格高度
系统应确保每个网格单元格有明确的高度。

#### Scenario: 单元格高度
- **WHEN** 网格单元格渲染时
- **THEN** 单元格有明确高度，Image fill 不产生警告

## Implementation Notes
- 使用 `aspect-ratio` 或 `min-h-0` 确保高度
- 或者使用 CSS Grid 的 `minmax(0, 1fr)` 配合 `min-h-0`
