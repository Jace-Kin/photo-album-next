# 修复主副标题动态效果显示问题 Spec

## Why
当 `fullWidth=true` 时，Canvas 宽度等于容器宽度，但容器宽度可能小于文字实际宽度，导致文字边缘被裁剪。被裁剪的文字像素无法正确显示，出现默认白色区域。

## What Changes
- 把主副标题文字容器宽度、Canvas 宽度及颜色抓取宽度都设置成全屏宽
- 緻加 `fullScreen` 属性，确保所有宽度一致

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 宽度计算逻辑
  - `app/page.tsx` - 组件调用

## ADDED Requirements

### Requirement: 容器宽度、Canvas 宽度及颜色抓取宽度一致
系统应确保主副标题文字容器宽度、Canvas 宽度及颜色抓取宽度都设置成全屏宽。

#### Scenario: 全屏宽度
- **WHEN** `fullScreen=true` 时
- **THEN** 容器宽度、Canvas 宽度及颜色抓取宽度都等于屏幕宽度
