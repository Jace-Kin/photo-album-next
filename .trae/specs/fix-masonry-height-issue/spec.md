# 修复瀑布流每行高度相同问题 Spec

## Why
用户反馈瀑布流布局每一行高度都一样，这不是真正的瀑布流。需要调查原因并修复。

## What Changes
- 调查为什么每张图片高度相同
- 确保高度随机化正确应用
- 可能需要调整 CSS 或高度计算逻辑

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局组件

## ADDED Requirements

### Requirement: 瀑布流高度差异明显
系统 SHALL 显示高度明显不同的瀑布流布局。

#### Scenario: 高度差异
- **WHEN** 显示瀑布流时
- **THEN** 每张图片高度不同（100-400px）
- **AND** 视觉上可以明显看出高度差异

## Investigation Notes

### 当前实现分析
1. `MIN_HEIGHT_RATIO = 0.5`, `MAX_HEIGHT_RATIO = 2.0`
2. `displayHeight = 200 / aspectRatio` (100-400px)
3. `heightStyle = { height: '${height}px' }`

### 可能的问题
1. `photo.aspectRatio` 可能没有正确传递
2. CSS `object-cover` 可能导致图片看起来高度相同
3. 可能需要检查实际渲染的 DOM 元素高度

### 解决方案
1. 添加调试日志检查 `aspectRatio` 值
2. 确保高度样式正确应用
3. 可能需要使用 `!important` 或更具体的选择器
