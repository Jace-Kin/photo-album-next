# 主副标题文字居中对齐 Spec

## Why
首页主副标题使用 Canvas 渲染文字，但 Canvas 内的文字对齐方式是左对齐（`textAlign: 'left'`），导致文字无法真正居中显示。用户需要主副标题两行文字都居中对齐。

## What Changes
- 修改 DynamicColorTitle 组件，将 Canvas 文字对齐方式从左对齐改为居中对齐
- 调整文字绘制位置，使文字在 Canvas 中居中

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - Canvas 文字渲染对齐方式

## ADDED Requirements

### Requirement: Canvas 文字居中对齐
系统应确保 Canvas 渲染的文字居中对齐。

#### Scenario: 文字居中
- **WHEN** 用户查看首页时
- **THEN** 主标题和副标题的文字都在各自容器中居中显示

### Requirement: 保持响应式居中
系统应确保在不同屏幕尺寸下文字始终居中。

#### Scenario: 响应式居中
- **WHEN** 屏幕尺寸变化时
- **THEN** 主副标题文字仍然保持居中对齐
