# 修复主副标题动态效果显示问题 Spec

## Why
当前代码中采样坐标计算存在符号错误：`sampleX = Math.floor(x - textLeftInCanvas + sampleOffsetX)`，应该是 `sampleX = Math.floor(x - textLeftInCanvas - sampleOffsetX)`。这导致当文字部分超出媒体边界时，采样坐标计算错误，出现默认白色区域。

## What Changes
- 修正采样坐标计算中 `sampleOffsetX` 和 `sampleOffsetY` 的符号
- 确保所有文字像素都能正确获取媒体颜色

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 采样坐标计算

## ADDED Requirements

### Requirement: 采样坐标正确计算
系统应确保采样坐标正确映射到媒体区域。

#### Scenario: 文字超出媒体边界
- **WHEN** 文字部分超出媒体边界时
- **THEN** 采样坐标正确计算，所有文字像素都能获取到正确的媒体颜色
