# 修复 Image fill 高度警告（续） Spec

## Why
上一次修复只添加了 `h-full` 到单元格，但问题的根源是父容器没有明确的高度。PhotoCollageBackground 使用 `absolute inset-0`，需要父容器有明确的高度。

## What Changes
- 为 PhotoCollageBackground 的父容器添加明确的高度
- 确保容器链的高度传递正确

## Impact
- Affected code: 
  - `app/gallery/page.tsx` - PhotoCollageBackground 父容器样式

## ADDED Requirements

### Requirement: 父容器高度
系统应确保 PhotoCollageBackground 的父容器有明确高度。

#### Scenario: 容器高度
- **WHEN** PhotoCollageBackground 组件渲染
- **THEN** 父容器有明确高度，Image fill 不产生警告

## Implementation Notes
- 当前父容器只有 `min-h-[200px]`，需要添加固定高度
- 可以使用 `h-[200px]` 或其他合适的高度值
- 或者使用 CSS Grid/Flex 布局确保高度传递
