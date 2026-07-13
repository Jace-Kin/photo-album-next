# 修复主副标题居中显示问题 Spec

## Why
当使用 `fullScreen=true` 时，容器宽度设置为 `100vw`，这会覆盖外层容器的居中效果，导致文字不在画面居中位置。

## What Changes
- 当 `DynamicColorTitle` 位于已居中的容器内时，不应该使用 `fullScreen`
- 或者修改容器定位逻辑，使其在所有情况下都能正确居中

## Impact
- Affected code:
  - `app/page.tsx` - 首页布局
  - `components/welcome/DynamicColorTitle.tsx` - 容器宽度逻辑

## ADDED Requirements

### Requirement: 文字在已居中的容器内正确显示
系统应确保当 `DynamicColorTitle` 位于已居中的容器内时，文字能正确显示。

#### Scenario: 已居中的容器
- **WHEN** `DynamicColorTitle` 位于使用 `absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2` 居中的容器内时
- **THEN** 文字正确显示在画面中心
