# 优化真正的瀑布流布局 Spec

## Why
用户反馈当前影集浏览页正文展示部分并不是真正的瀑布流骨架屏布局。需要优化确保是真正的瀑布流布局。

## What Changes
- 检查当前瀑布流布局实现
- 确保图片高度有明显的视觉差异
- 确保瀑布流分配算法正确工作
- 可能需要调整高度范围或布局方式

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局组件

## ADDED Requirements

### Requirement: 真正的瀑布流布局
系统 SHALL 显示真正的瀑布流布局。

#### Scenario: 瀑布流视觉效果
- **WHEN** 用户浏览影集页面
- **THEN** 每张图片高度不同
- **AND** 每列总高度不同
- **AND** 图片按最短列优先分配

#### Scenario: 高度差异明显
- **WHEN** 显示瀑布流时
- **THEN** 图片高度差异明显可见
- **AND** 不是所有图片高度相同

## Investigation Notes

### 当前实现分析
1. `getRandomHeightRatio` 返回 0.6-1.5 的随机值
2. `aspectRatio = randomRatio` (0.6-1.5)
3. `displayHeight = 200 / aspectRatio` (133-333px)
4. `heightStyle` 使用 `200 / photo.aspectRatio`

### 可能的问题
1. 高度范围可能不够大，视觉差异不明显
2. CSS flex 布局可能导致图片被拉伸
3. 需要检查实际渲染效果

### 解决方案
1. 增大高度比例范围（如 0.5-2.0）
2. 确保图片不被 CSS 拉伸
3. 可能需要使用 CSS Grid 或绝对定位
