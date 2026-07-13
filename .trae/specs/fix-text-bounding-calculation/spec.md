# 修复主副标题文字显示不全 Spec

## Why
在 `measureText` 函数中，当 `textAlign = 'center'` 时，`metrics.actualBoundingBoxLeft` 返回的是从文字中心到左边界的距离，但代码中将其作为文字左边界来计算，导致采样坐标计算错误，文字显示不全。

## What Changes
- 修正 `actualBoundingBoxLeft` 的计算逻辑
- 当 `textAlign = 'center'` 时，文字左边界应该是 `textOffsetX - actualBoundingBoxLeft`

## Impact
- Affected code:
  - `components/welcome/DynamicColorTitle.tsx` - `measureText` 函数

## ADDED Requirements

### Requirement: 正确计算文字边界
系统应正确计算文字在 Canvas 中的边界位置。

#### Scenario: 居中对齐文字
- **WHEN** 使用 `textAlign = 'center'` 时
- **THEN** 正确计算文字左边界和右边界
