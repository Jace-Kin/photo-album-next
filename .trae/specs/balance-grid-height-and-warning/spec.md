# 平衡 Grid 自动分配行高和 Image fill 高度警告 Spec

## Why
移除 minHeight 后，Grid 可以自动分配行高，但轮播图片在渲染瞬间父元素高度为 0，导致警告。需要在保证 Grid 自动分配行高的同时，确保单元格有最小高度。

## What Changes
- 使用 CSS 计算的 min-height，基于容器高度和行数
- 确保 min-height 不会影响 Grid 的自动分配

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 单元格样式

## ADDED Requirements

### Requirement: Grid 自动分配 + 最小高度
系统应在保证 Grid 自动分配行高的同时，确保单元格有最小高度。

#### Scenario: 单元格高度
- **WHEN** Grid 单元格渲染时
- **THEN** 单元格有最小高度，Image fill 不产生警告

## Implementation Notes
- 容器高度 320px，padding 16px，剩余 304px
- 4 行 + 3 个 gap (24px)
- 每行最小高度 = (304 - 24) / 4 = 70px
- 使用 min-height: 70px 确保单元格有最小高度
- 这不会影响 Grid 的 1fr 分配，因为 70px < 实际行高
