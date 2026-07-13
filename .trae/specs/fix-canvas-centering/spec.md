# 修复主副标题居中显示问题 Spec

## Why
当 `fullScreen=true` 时：
1. 容器宽度设置为 `100vw`
2. 容器使用 `absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2` 居中
3. Canvas 使用 `position: absolute; top: 0; left: 0;` 定位

问题在于：
- 容器宽度是 `100vw`，这意味着容器会从 `-50vw` 延伸到 `50vw`
- 但 Canvas 宽度是 `window.innerWidth * dpr`，Canvas 从容器左上角开始
- 文字在 Canvas 中居中（`textOffsetX = canvasWidth / 2`）
- 但 Canvas 的 `left: 0` 意味着 Canvas 从容器左边界开始

这导致文字位置计算错误。

## What Changes
- 当 `fullScreen=true` 时，Canvas 应该在容器中居中
- 或者容器宽度应该等于文字实际宽度，而不是 `100vw`

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - Canvas 定位逻辑

## ADDED Requirements

### Requirement: Canvas 在容器中居中
系统应确保 Canvas 在容器中正确居中。

#### Scenario: 全屏模式
- **WHEN** `fullScreen=true` 时
- **THEN** Canvas 在容器中居中显示
