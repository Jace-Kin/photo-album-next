# 优化照片网格加载速度 Spec

## Why
当前进入影集浏览页后，欢迎文字背景照片网格中的照片加载时间较长，影响用户体验。需要优化照片的读取和加载速度。

## What Changes
- 优化图片加载策略
- 调整图片 sizes 属性
- 考虑图片预加载
- 优化 API 响应速度

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx`
  - `app/api/collage/route.ts`

## ADDED Requirements
### Requirement: 快速加载
系统应优化照片加载速度，减少用户等待时间。

#### Scenario: 页面加载
- **WHEN** 用户进入影集浏览页
- **THEN** 照片应快速加载显示

#### Scenario: 图片尺寸
- **WHEN** 加载网格中的小图片
- **THEN** 应使用适当的图片尺寸，避免加载过大图片

## Implementation Notes
- 当前 sizes="150px" 可能不够精确
- 考虑使用 Next.js Image 的 placeholder 属性
- 可以考虑预加载关键图片
- API 可以考虑缓存照片尺寸信息
