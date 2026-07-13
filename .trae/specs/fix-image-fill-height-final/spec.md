# 修复 Image fill 高度警告（最终） Spec

## Why
CSS Grid 子元素使用 `h-full` 与 Grid 行高分配冲突，导致高度计算为 0。需要移除 `h-full` 并让 CSS Grid 自动分配高度。

## What Changes
- 移除网格单元格的 `h-full` 类
- 让 CSS Grid 的 `gridTemplateRows: 'repeat(3, 1fr)'` 自动分配高度

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 网格单元格样式

## ADDED Requirements

### Requirement: Grid 高度分配
系统应让 CSS Grid 自动分配行高，而不是手动设置 h-full。

#### Scenario: Grid 高度
- **WHEN** CSS Grid 渲染
- **THEN** 行高由 Grid 自动分配，Image fill 不产生警告

## Implementation Notes
- 移除单元格 div 的 `h-full` 类
- CSS Grid 的 `gridTemplateRows: 'repeat(3, 1fr)'` 会自动分配高度
- 父容器已有 `h-[200px]` 固定高度
