# 修复主副标题居中显示问题 Spec

## Why
当 `fullScreen=true` 时：
1. 容器宽度设置为 `100vw`
2. 容器使用 `absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2` 居中
3. 但 Canvas 宽度是 `window.innerWidth * dpr`

问题在于：Canvas 宽度是 `window.innerWidth * dpr`，但容器宽度是 `100vw`。两者一致，但文字在 Canvas 中居中（`textOffsetX = canvasWidth / 2`），在容器中也居中。

但问题可能是：
1. 初始渲染时 `containerWidth` 为 0，导致 Canvas 尺寸错误
2. 媒体切换后重新渲染时尺寸不一致

## What Changes
- 确保 `containerWidth` 在首次渲染前就正确设置
- 确保所有渲染场景使用一致的容器宽度

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 容器宽度初始化

## ADDED Requirements

### Requirement: 容器宽度正确初始化
系统应在首次渲染前正确设置容器宽度。

#### Scenario: 首次渲染
- **WHEN** 组件首次渲染时
- **THEN** 容器宽度已正确设置为 `window.innerWidth`
