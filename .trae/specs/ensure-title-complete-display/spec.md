# 确保主副标题文字完整显示 Spec

## Why
影集首页主副标题在动态效果变换时会偶发显示不全的现象。原因是当 `fullWidth=true` 时，Canvas 宽度占满父容器宽度，但媒体像素采样时 `availableWidth` 可能小于 Canvas 宽度，导致超出可用区域的文字像素被清除。

## What Changes
- 修改像素处理逻辑，当文字像素超出媒体可用区域时，使用默认颜色（白色）显示，而不是清除像素
- 确保所有文字像素都能正确显示，同时保持现有的动态效果不变

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 像素处理逻辑

## ADDED Requirements

### Requirement: 文字完整显示
系统应确保所有文字像素都能正确显示，即使在媒体可用区域不足的情况下。

#### Scenario: 媒体区域不足
- **WHEN** Canvas 宽度大于媒体可用区域时
- **THEN** 文字边缘像素使用默认颜色（白色）显示，而不是被清除

### Requirement: 保持现有效果
系统应保持所有现有的动态效果不变。

#### Scenario: 动态效果
- **WHEN** 媒体元素变化时
- **THEN** 过渡动画效果保持不变
