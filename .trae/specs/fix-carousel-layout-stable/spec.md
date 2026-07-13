# 修复照片轮播时网格布局变化导致空白 Spec

## Why
当前照片轮播逻辑存在问题：
1. 在轮播更新时，代码会更新 `colSpan`（第157行）
2. 如果新照片是横向（landscape），`colSpan` 会变成 2
3. 这会导致网格单元格的大小在轮播时改变
4. 网格布局变化会导致空白位置

## What Changes
- 在轮播时不改变 `colSpan`
- `colSpan` 应该在初始化时确定，并在轮播时保持不变
- 或者，在选择下一张照片时，选择与当前单元格 `colSpan` 兼容的照片

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 轮播更新逻辑

## ADDED Requirements

### Requirement: 轮播时网格布局不变
系统应确保照片轮播时网格布局不变，不会出现空白。

#### Scenario: 照片轮播
- **WHEN** 照片轮播时
- **THEN** 网格单元格大小不变，无空白

## Implementation Notes
- 移除轮播更新时对 `colSpan` 的修改
- 保持单元格大小在轮播时不变
