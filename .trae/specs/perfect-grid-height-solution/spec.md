# 完美解决 Grid 行高分配、Image 警告和响应式整行显示 Spec

## Why
需要同时满足三个条件：
1. Grid 使用 `repeat(N, 1fr)` 自动平均分配行高
2. 浏览器控制台不报错（Image fill 高度为 0 的警告）
3. 响应式布局时是整行，不会出现半行

## What Changes
- 使用 CSS Grid 的 `minmax(min-content, 1fr)` 确保最小高度
- 为单元格添加 `min-height: 0` 解决高度塌陷
- 使用 `overflow: hidden` 确保内容不溢出
- 确保容器高度固定，Grid 自动分配

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 样式

## ADDED Requirements

### Requirement: Grid 自动分配行高
系统应使用 `repeat(N, 1fr)` 自动平均分配行高。

#### Scenario: Grid 行高
- **WHEN** Grid 渲染时
- **THEN** 行高自动平均分配，无半行

### Requirement: Image 无警告
系统应确保 Image fill 不产生高度为 0 的警告。

#### Scenario: Image 高度
- **WHEN** Image 渲染时
- **THEN** 父元素有明确高度，无警告

### Requirement: 响应式整行
系统应确保响应式布局时显示整行。

#### Scenario: 响应式布局
- **WHEN** 屏幕尺寸变化时
- **THEN** Grid 行数正确，无半行显示

## Implementation Notes
- 使用 `gridTemplateRows: repeat(N, minmax(0, 1fr))` 确保最小高度为 0
- 为单元格添加 `min-h-0` 和 `h-full` 确保高度传递
- 容器高度固定，Grid 自动分配
- 关键：使用 `overflow: hidden` 确保内容不溢出导致高度塌陷
