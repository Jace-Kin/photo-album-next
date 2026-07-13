# 优化首页小屏幕间距和居中布局 Spec

## Why
在小分辨率屏幕下，当前首页各元素之间的间距过大，导致整体内容高度超出屏幕可视区域，标题无法保持居中位置。需要在小屏幕上适当缩小间距，确保内容整体居中显示。

## What Changes
- 在小屏幕下减少各元素之间的间距
- 优化整体内容区域的垂直居中效果
- 确保内容在小屏幕上完整显示且居中

## Impact
- Affected code:
  - `app/page.tsx` - 首页布局间距调整

## ADDED Requirements

### Requirement: 小屏幕间距优化
系统应确保在小屏幕下各元素之间的间距适当缩小。

#### Scenario: 移动端间距
- **WHEN** 屏幕宽度 < 640px
- **THEN** 各元素间距缩小，整体内容高度减少

### Requirement: 内容居中显示
系统应确保标题和整体内容在屏幕上垂直居中显示。

#### Scenario: 垂直居中
- **WHEN** 用户查看首页时
- **THEN** 标题位置尽量居中，整体内容在屏幕中央

## Implementation Notes
- 减少小屏幕下的 margin 和 padding 值
- 使用更紧凑的响应式间距类
- 确保 flexbox 居中效果正常工作
