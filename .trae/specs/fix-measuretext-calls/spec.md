# 修复主副标题位置错位问题 Spec

## Why
在媒体切换时，`measureText` 被调用时没有传入正确的 `containerW` 参数，导致 Canvas 尺寸计算错误，文字位置错位。

## What Changes
- 确保所有调用 `measureText` 的地方都传入正确的容器宽度参数

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - `measureText` 调用

## ADDED Requirements

### Requirement: 所有 measureText 调用传入正确参数
系统应确保所有调用 `measureText` 的地方都传入正确的容器宽度参数。

#### Scenario: 媒体切换
- **WHEN** 媒体切换时
- **THEN** `measureText` 传入正确的容器宽度参数
