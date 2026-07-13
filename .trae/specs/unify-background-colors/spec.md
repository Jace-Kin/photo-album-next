# 统一影集浏览页底色和网格间隔颜色 Spec

## Why
当前页面最底层底色是白色（`bg-background`），但欢迎文字背景网格的单元格背景是灰色（`bg-gray-200`），导致网格中间间隔位置的颜色与页面底色不一致。

## What Changes
- 将网格单元格的背景色从 `bg-gray-200` 改为 `bg-white` 或 `bg-background`

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 网格单元格样式

## ADDED Requirements

### Requirement: 统一底色
系统应确保网格间隔颜色与页面底色一致。

#### Scenario: 颜色统一
- **WHEN** 用户查看欢迎区域时
- **THEN** 网格间隔颜色与页面底色一致

## Implementation Notes
- 将 `bg-gray-200` 改为 `bg-white` 或 `bg-background`
