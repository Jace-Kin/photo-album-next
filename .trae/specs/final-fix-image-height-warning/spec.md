# 彻底解决 Image fill 高度为 0 警告（CSS 变量方案）Spec

## Why
问题根源：
1. CSS Grid 的 `1fr` 在初始渲染时高度计算为 0
2. 轮播图片在单元格高度确定之前就开始渲染
3. 之前使用固定的 min-height 会导致响应式布局时出现半行

## What Changes
- 使用 CSS 变量动态计算行高
- `--row-height: calc((100% - padding * 2 - gap * (rows - 1)) / rows)`
- 单元格使用 `min-height: var(--row-height)` 确保最小高度
- 当 Grid 计算完成后，实际高度会覆盖 min-height

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 样式

## ADDED Requirements

### Requirement: 动态计算行高
系统应使用 CSS 变量动态计算行高，确保响应式布局时不会出现半行。

#### Scenario: 响应式布局
- **WHEN** 屏幕尺寸变化时
- **THEN** 行高自动重新计算，无半行

### Requirement: 单元格始终有高度
系统应确保单元格在任何渲染阶段都有明确的高度。

#### Scenario: 轮播图片加载
- **WHEN** 轮播图片渲染时
- **THEN** 父元素有明确高度，Image fill 不产生警告

## Implementation Notes
- 使用 CSS `calc()` 和百分比确保动态计算
- 公式：`--row-height: calc((100% - 2rem - 0.5rem * (rows - 1)) / rows)`
  - 100% = 容器高度
  - 2rem = padding (p-2 = 0.5rem * 4 = 2rem)
  - 0.5rem * (rows - 1) = gap 总和
- 单元格使用 `min-height: var(--row-height)`
