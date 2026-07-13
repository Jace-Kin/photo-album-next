# 确保照片轮播时网格不留白 Spec

## Why
当前照片轮播逻辑存在问题：
1. 当 `isTransitioning && isNextPhotoLoaded` 为 true 时，当前照片变成透明（`opacity-0`）
2. 但下一张照片的 opacity 从 0 变为 100 需要时间
3. 在过渡期间，两个照片可能都是透明的，导致留白

## What Changes
- 修改过渡逻辑，确保任何时候都有照片显示
- 当前照片保持显示，直到下一张照片完全覆盖

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 照片过渡逻辑

## ADDED Requirements

### Requirement: 照片轮播无留白
系统应确保照片轮播时网格不留白。

#### Scenario: 照片轮播
- **WHEN** 照片轮播过渡时
- **THEN** 任何时候都有照片显示，无留白

## Implementation Notes
- 当前照片不应该变透明
- 下一张照片应该覆盖在当前照片上方
- 过渡完成后才更新 currentPhotoIndex
