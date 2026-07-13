# 优化影集浏览页图片预加载 Spec

## Why
虽然之前已经优化了照片 JSON 数据的预加载，但进入 Gallery 页面时仍有延迟，因为：
1. Gallery 页面的背景照片（collagePhotos）数据是在 Gallery 页面才获取的
2. 照片图片本身没有被预加载，只有 JSON 数据被缓存
3. 用户进入 Gallery 页面后，图片才开始加载，导致视觉上的延迟

## What Changes
- 在首页预加载 Gallery 页面的背景照片（collagePhotos）数据
- 在首页预加载照片图片（前 N 张优先预加载）
- 将 collagePhotos 数据缓存到 Zustand store
- Gallery 页面直接使用缓存的 collagePhotos 数据

## Impact
- Affected specs: optimize-gallery-entry-speed
- Affected code: 
  - `lib/store.ts` - 添加 collagePhotos 缓存
  - `lib/hooks/usePhotos.ts` - 添加图片预加载功能
  - `app/page.tsx` - 预加载 collagePhotos 和图片
  - `app/gallery/page.tsx` - 使用缓存的 collagePhotos

## ADDED Requirements

### Requirement: 首页预加载背景照片数据
系统 SHALL 在首页加载时预加载 Gallery 页面的背景照片数据。

#### Scenario: 首页预加载 collagePhotos
- **WHEN** 用户进入首页
- **THEN** 系统在后台静默加载 collagePhotos 数据并缓存到 store

#### Scenario: Gallery 页面使用缓存数据
- **WHEN** 用户进入 Gallery 页面
- **THEN** 直接使用已缓存的 collagePhotos 数据，无需重新请求

### Requirement: 首页预加载照片图片
系统 SHALL 在首页加载时预加载部分照片图片。

#### Scenario: 预加载首批照片图片
- **WHEN** 照片 JSON 数据加载完成
- **THEN** 系统预加载前 N 张照片的图片到浏览器缓存

#### Scenario: 预加载背景照片图片
- **WHEN** collagePhotos 数据加载完成
- **THEN** 系统预加载背景照片的图片到浏览器缓存

### Requirement: Gallery 页面即时渲染
系统 SHALL 确保 Gallery 页面进入时立即显示内容。

#### Scenario: 有缓存数据时立即显示
- **WHEN** 用户从首页进入 Gallery 页面
- **THEN** 页面立即渲染，照片和背景照片立即可见

#### Scenario: 图片已在浏览器缓存
- **WHEN** Gallery 页面渲染照片
- **THEN** 图片从浏览器缓存加载，无需网络请求
