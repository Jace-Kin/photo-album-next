# 主副标题文字居中对齐 Spec

## Why
DynamicColorTitle 组件的 Canvas 宽度是根据文字实际宽度计算的，导致主副标题两个 Canvas 宽度不同。当放在 `text-center` 容器中时，两行文字无法真正居中对齐。

## What Changes
- 修改 DynamicColorTitle 组件，让 Canvas 宽度占满父容器
- 文字在 Canvas 中居中绘制

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx`

## ADDED Requirements

### Requirement: Canvas 宽度占满父容器
系统应让 Canvas 宽度占满父容器宽度。

#### Scenario: 全宽 Canvas
- **WHEN** DynamicColorTitle 组件渲染时
- **THEN** Canvas 宽度等于父容器宽度

### Requirement: 文字在 Canvas 中居中
系统应在 Canvas 中心绘制文字。

#### Scenario: 居中绘制
- **WHEN** 文字绘制时
- **THEN** 文字在 Canvas 水平中心位置绘制
