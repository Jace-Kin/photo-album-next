# 深入调查瀑布流高度相同问题 Spec

## Why
用户反馈瀑布流布局每一行高度仍然相同，需要深入调查根本原因。

## What Changes
- 添加调试日志确认 aspectRatio 值
- 检查是否有 CSS 全局样式覆盖
- 确保高度样式正确应用

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局组件
  - `app/globals.css` - 全局样式

## ADDED Requirements

### Requirement: 瀑布流高度差异明显
系统 SHALL 显示高度明显不同的瀑布流布局。

#### Scenario: 高度差异可见
- **WHEN** 显示瀑布流时
- **THEN** 每张图片高度不同（100-400px）
- **AND** 视觉上可以明显看出高度差异

## Investigation Notes

### 当前实现分析
1. `getRandomHeightRatio(photoId)` 返回 0.5-2.0 的值
2. `displayHeight = 200 / aspectRatio` (100-400px)
3. `heightStyle` 包含 `height`, `minHeight`, `maxHeight`

### 可能的问题
1. **seededRandom 函数可能返回相同的值** - 如果所有 photoId 相同
2. **CSS 全局样式可能覆盖了高度**
3. **photo.aspectRatio 可能没有正确传递**

### 解决方案
1. 添加调试日志确认 aspectRatio 值
2. 检查全局 CSS 是否有覆盖
3. 使用更具体的选择器或 !important
