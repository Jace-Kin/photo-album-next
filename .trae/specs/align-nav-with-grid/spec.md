# 导航标题栏对齐欢迎文字背景网格 Spec

## Why
当前导航标题栏的文字标题和UI图标与欢迎文字背景图片网格边界不对齐，影响视觉一致性。需要设置左右间距，确保在所有分辨率设备下导航标题左边对齐网格左边界，UI图标右边对齐网格右边界。

## What Changes
- 调整导航标题栏的左右内边距
- 确保文字标题左边对齐欢迎文字背景图片网格左边界
- 确保UI图标右边对齐欢迎文字背景图片网格右边界
- 实现完整响应式设计

## Impact
- Affected code: 
  - `components/header/GalleryHeader.tsx`
  - 可能涉及 `app/gallery/page.tsx`

## ADDED Requirements
### Requirement: 导航栏对齐
系统应确保导航标题栏与欢迎文字背景图片网格边界对齐。

#### Scenario: 桌面端对齐
- **WHEN** 用户在桌面端访问页面
- **THEN** 导航标题左边对齐网格左边界，UI图标右边对齐网格右边界

#### Scenario: 移动端对齐
- **WHEN** 用户在移动端访问页面
- **THEN** 导航标题左边对齐网格左边界，UI图标右边对齐网格右边界

## Implementation Notes
- 需要统一导航栏和欢迎文字背景网格的容器宽度
- 使用相同的 max-width 和 padding 设置
- 确保响应式断点一致
