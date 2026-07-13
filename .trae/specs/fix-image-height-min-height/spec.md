# 彻底修复 Image fill 高度警告（最终方案） Spec

## Why
警告仍然出现在轮播图片（nextPhoto）加载时。问题是轮播图片在渲染瞬间，单元格的高度可能为 0。需要使用固定的 min-height 确保单元格始终有最小高度。

## What Changes
- 为 Grid 单元格添加固定的 min-height
- 确保单元格在任何情况下都有高度

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 单元格样式

## ADDED Requirements

### Requirement: 单元格最小高度
系统应确保 Grid 单元格始终有最小高度。

#### Scenario: 单元格高度
- **WHEN** Grid 单元格渲染时
- **THEN** 单元格有最小高度，Image fill 不产生警告

## Implementation Notes
- 容器高度 320px，4 行，每行约 80px
- 设置 min-height: 60px 确保单元格有最小高度
