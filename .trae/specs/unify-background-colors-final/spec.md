# 统一影集浏览页底色和网格间隔颜色（彻底方案）Spec

## Why
存在三个问题导致色差：
1. 空状态容器 `bg-gray-100` 而不是白色
2. Grid 容器没有背景色
3. 欢迎区域容器 `bg-background` 使用 `--color-background` 变量

## What Changes
- 空状态容器背景色改为白色
- Grid 容器添加背景色
- 欢迎区域容器背景色改为白色

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 空状态容器和 Grid 容器
  - `app/gallery/page.tsx` - 欢迎区域容器

## ADDED Requirements

### Requirement: 统一底色
系统应确保所有背景色都是白色。

#### Scenario: 颜色统一
- **WHEN** 用户查看欢迎区域时
- **THEN** 所有背景色都是白色，