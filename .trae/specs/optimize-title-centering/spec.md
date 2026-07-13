# 优化影集首页主副标题居中布局 Spec

## Why
用户希望主副标题尽量位于画面几何中心，同时保持 Flexbox 布局的响应式特性。

## What Changes
- 使用 CSS Grid 布局将页面分成三行
- 主副标题在中间行，确保位于画面几何中心
- 底部区域在第三行

## Impact
- Affected code:
  - `app/page.tsx` - 影集首页布局

## ADDED Requirements

### Requirement: 主副标题位于画面几何中心
系统应确保主副标题尽量位于画面几何中心。

#### Scenario: 不同屏幕尺寸
- **WHEN** 在不同屏幕尺寸下显示时
- **THEN** 主副标题始终位于画面几何中心
