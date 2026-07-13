# 确保主副标题文字完整显示 Spec

## Why
当前代码在媒体像素采样时存在坐标计算问题：当文字位置超出媒体边界时，`clampedTextOffsetX` 与 `textOffsetXInMedia` 不一致，但采样坐标仍使用 `sampleX = Math.floor(x - textLeftInCanvas)`，导致采样坐标与实际采样区域不对应。

## What Changes
- 修复媒体像素采样坐标计算逻辑
- 确保采样坐标正确映射到采样区域

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - 像素采样坐标计算

## ADDED Requirements

### Requirement: 采样坐标正确映射
系统应确保像素采样坐标正确映射到采样区域。

#### Scenario: 文字超出媒体边界
- **WHEN** 文字位置部分超出媒体边界时
- **THEN** 采样坐标正确映射到实际采样区域
