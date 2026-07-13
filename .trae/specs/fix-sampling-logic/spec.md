# 修复主副标题动态效果显示问题 Spec

## Why
当前代码中采样坐标计算逻辑存在错误。问题在于：
1. 当文字部分超出媒体边界时，采样区域被裁剪
2. 采样坐标映射逻辑不正确，导致部分文字像素无法正确获取媒体颜色

## What Changes
- 重新设计采样坐标计算逻辑
- 确保所有文字像素都能正确映射到媒体采样区域

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 采样坐标计算

## ADDED Requirements

### Requirement: 采样坐标正确映射
系统应确保采样坐标正确映射到媒体区域。

#### Scenario: 文字超出媒体边界
- **WHEN** 文字部分超出媒体边界时
- **THEN** 采样坐标正确计算，所有文字像素都能获取到正确的媒体颜色
