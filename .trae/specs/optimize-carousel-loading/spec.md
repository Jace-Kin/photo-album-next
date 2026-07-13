# 优化轮播照片加载体验 Spec

## Why
当前照片轮播时，个别网格中的图片加载较慢，导致显示不出来，影响用户体验。需要优化照片加载逻辑，确保轮播时图片能够快速显示。

## What Changes
- 预加载即将轮播的照片
- 使用图片缓存策略
- 添加图片加载状态处理
- 确保新图片加载完成后再开始过渡
- 保留照片实时更新功能

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements
### Requirement: 快速图片加载
系统应确保轮播时图片能够快速显示。

#### Scenario: 预加载照片
- **WHEN** 准备轮播新照片
- **THEN** 应预加载即将显示的照片

#### Scenario: 图片缓存
- **WHEN** 照片已加载过
- **THEN** 应使用缓存，无需重新加载

#### Scenario: 加载完成后再过渡
- **WHEN** 新照片未加载完成
- **THEN** 应等待加载完成后再开始过渡

### Requirement: 实时更新
系统应保留照片实时更新功能。

#### Scenario: 新增照片
- **WHEN** 用户将新照片添加到 `public/photos` 文件夹
- **THEN** 轮播应能自动识别并展示新照片

#### Scenario: 删除照片
- **WHEN** 用户从 `public/photos` 文件夹删除照片
- **THEN** 轮播应能自动移除已删除的照片

## Implementation Notes
- 使用 Image 组件的 onLoad 事件检测图片加载完成
- 预加载下一批即将轮播的照片
- 使用 Next.js Image 的缓存机制
- 可以考虑使用 low-quality placeholder
- 保持与 API 的数据同步，确保照片列表实时更新
