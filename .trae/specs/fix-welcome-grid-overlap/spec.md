# 修复欢迎文字背景网格叠放问题 Spec

## Why
之前的 aspect-ratio 修复导致网格单元格高度计算错误，照片叠到了一起。需要重新设计容器高度逻辑，确保欢迎文字容器和背景网格容器高度固定且一致。

## What Changes
- 移除 aspect-ratio 样式，恢复正常的 Grid 布局
- 固定欢迎文字容器高度为文字完全展开后的高度
- 固定背景网格容器高度与文字容器一致
- 确保高度在响应式布局下保持一致

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 布局样式
  - `app/gallery/page.tsx` - 容器高度设置
  - `components/welcome/TypingAnimation.tsx` - 文字容器高度

## ADDED Requirements

### Requirement: 固定容器高度
系统应确保欢迎文字容器和背景网格容器有固定的高度。

#### Scenario: 容器高度固定
- **WHEN** 页面渲染时
- **THEN** 欢迎文字容器和背景网格容器高度固定且一致

### Requirement: 响应式高度
系统应确保容器高度在不同屏幕尺寸下保持一致。

#### Scenario: 响应式布局
- **WHEN** 屏幕尺寸变化时
- **THEN** 容器高度保持一致，不会出现叠放问题

## Implementation Notes
- 移除 aspect-ratio 样式
- 使用固定的 height 值或 min-height + max-height 组合
- 确保网格容器使用 h-full 继承父容器高度
- Grid 行高使用 1fr 自动分配
