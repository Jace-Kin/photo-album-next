# 精准修复 Grid 行高计算问题 Spec

## Why
问题根源：`minHeight` 计算没有考虑 padding 和 gap。
- 容器高度：320px（桌面）
- padding：8px × 2 = 16px（p-2）
- gap：8px × 3 = 24px（gap-2，4行有3个gap）
- 实际可用高度：320 - 16 - 24 = 280px
- 实际行高：280 / 4 = 70px
- 但 minHeight 使用：320 / 4 = 80px

这导致 minHeight > 实际行高，单元格被撑大，出现半行。

## What Changes
- 修正 minHeight 计算，考虑 padding 和 gap
- 公式：`rowHeight = (containerHeight - padding * 2 - gap * (rows - 1)) / rows`

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - getSpanStyle 函数

## ADDED Requirements

### Requirement: 精确计算行高
系统应在计算 minHeight 时考虑 padding 和 gap。

#### Scenario: 行高计算
- **WHEN** 计算 minHeight 时
- **THEN** 使用实际可用高度，而非容器总高度

## Implementation Notes
- padding = 0.5rem × 4 = 2rem（移动端 p-1 = 0.25rem × 4 = 1rem）
- gap = 0.5rem × (rows - 1)（移动端 gap-1 = 0.25rem）
- 实际行高 = (containerHeight - padding - gap) / rows
