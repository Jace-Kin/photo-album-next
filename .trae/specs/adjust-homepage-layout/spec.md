# 调整首页布局使标题居中且提示文字在底部 Spec

## Why
当前首页布局中，所有元素都居中显示，但用户希望将主标题和副标题组合放置在画面几何中心位置，同时将"按 Enter 键进入"提示文字精确放置在画面底部边界，以获得更好的视觉效果和用户体验。

## What Changes
- 将页面内容整体向下移动
- 主标题和副标题组合位于画面几何中心
- "按 Enter 键进入"提示文字放置在画面底部边界
- 保持背景轮播照片位置不变

## Impact
- Affected code:
  - `app/page.tsx` - 首页布局调整

## ADDED Requirements

### Requirement: 主标题居中显示
系统应确保主标题和副标题组合位于画面的几何中心位置。

#### Scenario: 标题居中
- **WHEN** 用户查看首页时
- **THEN** 主标题和副标题组合位于画面垂直和水平方向的几何中心

### Requirement: 提示文字在底部
系统应确保"按 Enter 键进入"提示文字精确放置在画面底部边界位置。

#### Scenario: 提示文字位置
- **WHEN** 用户查看首页时
- **THEN** "按 Enter 键进入"提示文字位于画面底部边界

### Requirement: 响应式布局
系统应确保在不同分辨率和设备上布局合理。

#### Scenario: 响应式适配
- **WHEN** 屏幕尺寸变化时
- **THEN** 布局自动调整，保持视觉协调性

## Implementation Notes
- 使用 CSS flexbox 布局
- 主标题和副标题使用 `justify-center` 居中
- 提示文字使用 `absolute bottom` 定位到底部
- 确保背景轮播照片不受影响
