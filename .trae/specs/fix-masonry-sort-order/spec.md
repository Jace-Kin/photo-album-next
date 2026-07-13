# 修复瀑布流排序逻辑 Spec

## Why
CSS 多列布局的排序逻辑是从上到下、从左到右填充列，这与常规阅读习惯（从左到右、从上到下）不符。用户期望照片按照从左到右、从上到下的顺序排列。

## What Changes
- 使用 JavaScript 计算每列高度，手动将元素添加到最短的列
- 实现真正的瀑布流效果，同时保持从左到右、从上到下的阅读顺序

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局实现

## ADDED Requirements

### Requirement: 瀑布流排序逻辑符合阅读习惯
系统应确保瀑布流排序逻辑符合从左到右、从上到下的阅读习惯。

#### Scenario: 照片排序
- **WHEN** 展示照片时
- **THEN** 照片按照从左到右、从上到下的顺序排列，同时形成瀑布流效果
