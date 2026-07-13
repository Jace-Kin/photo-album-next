# 确保媒体像素采样覆盖完整文字范围 Spec

## Why
当前媒体像素采样时 `availableWidth` 的计算方式可能导致采样区域小于 Canvas 宽度，使得文字边缘的像素无法获取到正确的媒体颜色。用户需要确保 `availableWidth` 和文字实际宽度一致，确保所有文字范围内都能完整被采集并实施动态效果。

## What Changes
- 修改媒体像素采样逻辑，确保采样区域覆盖文字实际宽度
- `availableWidth` 应该等于文字实际宽度，而不是受限于媒体边界
- 当 `fullWidth=true` 时，采样区域应该跟随文字宽度变化

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 媒体像素采样逻辑

## ADDED Requirements

### Requirement: 媒体采样覆盖文字宽度
系统应确保媒体像素采样区域覆盖文字实际宽度。

#### Scenario: 采样区域覆盖文字
- **WHEN** 渲染文字时
- **THEN** 媒体像素采样宽度等于文字实际宽度

### Requirement: 采样跟随文字宽度变化
系统应确保媒体像素采样区域跟随文字宽度变化而同步变化。

#### Scenario: 动态宽度
- **WHEN** 文字宽度变化时
- **THEN** 媒体像素采样宽度同步变化
