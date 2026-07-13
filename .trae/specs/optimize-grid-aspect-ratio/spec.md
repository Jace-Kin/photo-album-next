# 优化照片网格宽高比 Spec

## Why
当前照片网格使用固定大小的单元格，无法根据照片方向（横向/竖向）智能适配，导致照片被裁剪。需要实现智能网格布局，根据照片的实际宽高比动态分配网格大小。

## What Changes
- 在 API 端获取照片的实际尺寸信息（宽度、高度）
- 根据照片宽高比判断照片方向（横向/竖向/正方形）
- 智能分配网格单元格大小：横向照片使用更宽的单元格，竖向照片使用更窄的单元格
- 增加网格列数以提供更灵活的布局

## Impact
- Affected code: 
  - `app/api/collage/route.ts` - 添加照片尺寸信息
  - `components/welcome/PhotoCollageBackground.tsx` - 智能网格分配

## ADDED Requirements
### Requirement: 智能网格布局
系统应根据照片的实际宽高比智能分配网格单元格大小。

#### Scenario: 竖向照片展示
- **WHEN** 照片高度大于宽度（竖向）
- **THEN** 分配较窄的单元格（如 col-span-1）

#### Scenario: 横向照片展示
- **WHEN** 照片宽度大于高度（横向）
- **THEN** 分配较宽的单元格（如 col-span-2）

#### Scenario: 正方形照片展示
- **WHEN** 照片宽高接近
- **THEN** 分配标准单元格

## Implementation Notes
- 手机照片通常是 3:4 竖向比例
- 需要在 API 端读取照片尺寸（使用 sharp 或 image-size 库）
- 前端根据照片比例动态计算 span 类
- 网格列数增加（如 8 列），提供更细粒度的布局控制
