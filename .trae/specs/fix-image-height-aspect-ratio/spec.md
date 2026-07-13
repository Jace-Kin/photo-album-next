# 彻底修复 Image fill 高度警告（使用 aspect-ratio） Spec

## Why
之前的修复方法（min-h-0, minmax(0, 1fr)）都没有完全解决问题。需要使用 `aspect-ratio` 来确保网格单元格有固定的宽高比，从而保证高度始终有效。

## What Changes
- 为网格单元格添加 `aspect-ratio` 确保高度
- 或者使用固定的 `height` 值

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 网格单元格样式

## ADDED Requirements

### Requirement: 单元格固定宽高比
系统应确保每个网格单元格有固定的宽高比。

#### Scenario: 单元格高度
- **WHEN** 网格单元格渲染时
- **THEN** 单元格有固定宽高比，高度始终有效

## Implementation Notes
- 使用 `aspect-ratio: 1` 或其他合适的比例
- 确保单元格在任何情况下都有高度
