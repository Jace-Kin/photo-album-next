# 扩展欢迎文字背景网格为 4 行 Spec

## Why
当前网格容器高度不够，欢迎文字无法完整展示。需要将网格从 3 行扩展到 4 行，并相应调整容器高度。

## What Changes
- 将网格从 3 行扩展到 4 行
- 增加容器高度以适应 4 行网格
- 更新网格单元格生成逻辑

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 行数
  - `app/gallery/page.tsx` - 容器高度
  - `lib/utils/gridPhotos.ts` - 网格生成逻辑（可能需要调整）

## ADDED Requirements

### Requirement: 4 行网格布局
系统应将背景网格扩展为 4 行。

#### Scenario: 网格行数
- **WHEN** 背景网格渲染时
- **THEN** 显示 4 行网格，欢迎文字完整展示

### Requirement: 容器高度适配
系统应调整容器高度以适应 4 行网格。

#### Scenario: 容器高度
- **WHEN** 页面渲染时
- **THEN** 容器高度足够展示完整的欢迎文字和 4 行网格

## Implementation Notes
- 将 gridTemplateRows 从 'repeat(3, 1fr)' 改为 'repeat(4, 1fr)'
- 将容器高度从 h-[200px] 增加到 h-[280px] 或更高
- 可能需要调整 gridPhotos.ts 中的网格生成逻辑
