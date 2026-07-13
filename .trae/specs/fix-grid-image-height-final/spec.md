# 彻底修复 Image fill 高度为 0 警告 Spec

## Why
CSS Grid 单元格的高度在某些渲染阶段可能为 0，导致 Next.js Image 组件的 fill 属性无法正确计算高度。需要确保 Grid 单元格始终有明确的高度。

## What Changes
- 为 Grid 单元格添加明确的高度样式
- 使用 CSS Grid 的 align-items: stretch 确保单元格填满行高

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 单元格样式

## ADDED Requirements

### Requirement: Grid 单元格高度
系统应确保 Grid 单元格始终有明确的高度。

#### Scenario: 单元格高度
- **WHEN** Grid 渲染时
- **THEN** 单元格有明确高度，Image fill 不产生警告

## Implementation Notes
- 添加 align-items: stretch 到 Grid 容器
- 或者使用 align-self: stretch 到单元格
- 确保单元格有 min-height
