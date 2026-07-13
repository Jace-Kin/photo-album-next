# 修复主副标题文字位置错位 Spec

## Why
当媒体元素变化触发过渡动画时，`renderPixelComplementary` 被调用时没有传入正确的容器宽度参数，导致文字渲染尺寸与初始尺寸不一致，出现位置错位和文字丢失。

## What Changes
- 确保在所有渲染场景中都传入正确的容器宽度参数
- 修复媒体切换时的渲染逻辑

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 渲染逻辑

## ADDED Requirements

### Requirement: 渲染时使用正确的容器宽度
系统应在所有渲染场景中都使用正确的容器宽度参数。

#### Scenario: 媒体切换
- **WHEN** 媒体元素变化触发过渡动画时
- **THEN** 渲染时使用正确的容器宽度
