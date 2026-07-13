# 彻底统一影集浏览页底色和网格间隔颜色 Spec

## Why
网格容器有 `gap-1 sm:gap-2`，这些间隔位置没有背景色，导致显示的是父容器的颜色。需要给网格容器添加白色背景。

## What Changes
- 给网格容器添加白色背景
- 确保所有间隔位置都是白色

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 容器样式

## ADDED Requirements

### Requirement: 统一底色
系统应确保所有间隔位置的颜色与页面底色一致。

#### Scenario: 颜色统一
- **WHEN** 用户查看欢迎区域时
- **THEN** 所有间隔位置都是白色

## Implementation Notes
- 给网格容器添加 `bg-white` 或 `bg-background`
