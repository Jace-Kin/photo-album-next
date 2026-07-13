# 彻底统一所有背景色为纯白 Spec

## Why
发现以下问题导致色差：
1. 标题栏使用 `bg-white/80`（80% 不透明度的白色）
2. 页面底色使用 `bg-background`（CSS 变量 `#FFFFFF`）
3. 欢迎区域容器使用 `bg-background`
4. 可能存在 CSS 变量未正确生效的问题

## What Changes
- 将所有背景色统一使用 `bg-white`（Tailwind 的纯白色）
- 移除对 CSS 变量 `--color-background` 的依赖

## Impact
- Affected code: 
  - `app/gallery/page.tsx` - 页面底色和欢迎区域容器
  - `components/header/GalleryHeader.tsx` - 标题栏背景
  - `components/welcome/PhotoCollageBackground.tsx` - 网格容器

## ADDED Requirements

### Requirement: 统一纯白底色
系统应确保所有背景色都是纯白色 `#FFFFFF`。

#### Scenario: 颜色统一
- **WHEN** 用户查看页面时
- **THEN** 所有背景色都是纯白色，无色差

## Implementation Notes
- 使用 `bg-white` 替代 `bg-background`
- 使用 `bg-white` 替代 `bg-white/80`
- 确保所有容器都使用纯白色
