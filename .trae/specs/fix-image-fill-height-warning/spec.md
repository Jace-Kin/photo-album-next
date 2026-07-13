# 修复 Image fill 高度为 0 警告 Spec

## Why
Next.js Image 组件使用 `fill` 属性时，父元素需要有明确的高度。当前 PhotoCollageBackground 组件中的网格单元格在初始渲染时高度可能为 0，导致控制台警告。

## What Changes
- 确保网格单元格父元素有明确的高度
- 添加 CSS 确保单元格容器高度正确

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 网格单元格样式

## ADDED Requirements

### Requirement: Image fill 高度
系统应确保使用 fill 属性的 Image 组件的父元素有明确高度。

#### Scenario: 网格单元格高度
- **WHEN** PhotoCollageBackground 组件渲染
- **THEN** 网格单元格有明确的高度，Image fill 不产生警告

## Implementation Notes
- 网格容器使用 `h-full` 确保高度
- 单元格使用 `h-full` 或 `aspect-ratio` 确保高度
- 检查 CSS Grid 行高设置
