# 优化影集首页响应式布局防止元素重叠 Spec

## Why
当前首页使用绝对定位和固定偏移值来布局元素，在小屏幕分辨率下可能导致元素重叠或被截断，无法完整展示所有内容。需要优化为真正的响应式布局，确保所有元素在不同屏幕尺寸下都能完整显示且不重叠。

## What Changes
- 将首页布局从绝对定位改为 flexbox 垂直布局
- 使用相对单位和响应式间距替代固定偏移值
- 确保每个元素都有明确的高度和间距
- 优化小屏幕下的字体大小和间距

## Impact
- Affected code:
  - `app/page.tsx` - 首页布局结构
  - `components/welcome/StatsDisplay.tsx` - 统计显示组件响应式

## ADDED Requirements

### Requirement: 首页内容完整展示
系统应确保首页所有内容在任何屏幕尺寸下都能完整展示。

#### Scenario: 小屏幕展示
- **WHEN** 屏幕宽度 < 640px
- **THEN** 所有内容（标题、描述、统计、按钮）完整显示，无截断

#### Scenario: 中等屏幕展示
- **WHEN** 屏幕宽度 640px - 1024px
- **THEN** 所有内容完整显示，间距适中

### Requirement: 元素不重叠
系统应确保首页所有元素在任何屏幕尺寸下都不会重叠。

#### Scenario: 元素间距
- **WHEN** 用户查看首页时
- **THEN** 标题、描述、统计、按钮之间有明确的间距，不会重叠

### Requirement: 内容同步缩放
系统应确保首页内容随屏幕尺寸变化同步缩放。

#### Scenario: 响应式缩放
- **WHEN** 屏幕尺寸变小时
- **THEN** 字体大小、间距、按钮大小同步缩小

## Implementation Notes
- 使用 flexbox `flex-col` 替代绝对定位
- 使用 `gap-*` 替代固定偏移值
- 使用 `clamp()` 函数实现流畅的字体缩放
- 确保容器高度适应内容
