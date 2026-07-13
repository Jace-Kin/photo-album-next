# 优化瀑布流骨架屏和欢迎文字网格边界一致 Spec

## Why
用户需要瀑布流骨架屏容器的左右内边界和欢迎文字背景网格的左右边界保持一致。

## What Changes
- 确保瀑布流骨架屏容器和欢迎文字背景网格的左右边界对齐
- 统一两者的布局边界

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流骨架屏布局
  - `components/welcome/PhotoCollageBackground.tsx` - 欢迎文字背景网格
  - `app/page.tsx` - 首页布局

## ADDED Requirements

### Requirement: 边界一致
系统应确保瀑布流骨架屏容器和欢迎文字背景网格的左右边界一致。

#### Scenario: 边界对齐
- **WHEN** 显示页面时
- **THEN** 瀑布流骨架屏容器和欢迎文字背景网格的左右边界对齐
