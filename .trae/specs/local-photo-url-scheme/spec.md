# Next.js Image 组件优化 Spec

## Why
当前项目中部分组件使用原生 `<img>` 标签，且 `next.config.ts` 中设置了 `images.unoptimized: true`，禁用了 Next.js 的图片优化功能。通过启用 Next.js Image 组件优化，可以获得以下好处：
- 自动图片压缩和格式转换（WebP/AVIF）
- 响应式图片自动生成
- 懒加载和占位符支持
- 防止布局偏移（CLS）

## What Changes
- 启用 Next.js 图片优化功能（移除 `unoptimized: true`）
- 将 PhotoGrid、PhotoModal、BannerSlider 中的原生 `<img>` 替换为 `next/image` 组件
- 配置图片尺寸和占位符

## Impact
- Affected code:
  - `next.config.ts` - 启用图片优化
  - `components/gallery/PhotoGrid.tsx` - 替换 img 标签
  - `components/gallery/PhotoModal.tsx` - 替换 img 标签
  - `components/welcome/BannerSlider.tsx` - 替换 img 标签
  - `components/gallery/MasonryLayout.tsx` - 检查是否需要替换

## ADDED Requirements

### Requirement: 启用 Next.js 图片优化
系统应启用 Next.js 的图片优化功能。

#### Scenario: 图片优化配置
- **WHEN** 构建项目时
- **THEN** 图片自动压缩并转换为现代格式

#### Scenario: 响应式图片
- **WHEN** 用户在不同设备上访问时
- **THEN** 自动加载合适尺寸的图片

### Requirement: 使用 Next.js Image 组件
所有图片显示应使用 `next/image` 组件。

#### Scenario: PhotoGrid 图片加载
- **WHEN** 用户浏览照片网格时
- **THEN** 图片使用 Image 组件加载，支持懒加载和占位符

#### Scenario: PhotoModal 图片显示
- **WHEN** 用户打开照片弹窗时
- **THEN** 图片使用 Image 组件显示，确保最佳质量

#### Scenario: BannerSlider 轮播
- **WHEN** 首页轮播图切换时
- **THEN** 图片使用 Image 组件，支持预加载

## MODIFIED Requirements

### Requirement: next.config.ts 配置
更新图片配置以启用优化功能。

```typescript
images: {
  remotePatterns: [],
  formats: ['image/avif', 'image/webp'],
  deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
  imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
}
```

## Implementation Notes

### 1. next.config.ts 修改
- 移除 `unoptimized: true`
- 添加图片格式和尺寸配置

### 2. PhotoGrid.tsx 修改
- 将 `<img>` 替换为 `<Image>`
- 添加 `sizes` 属性以支持响应式
- 使用 `placeholder="blur"` 或 CSS 占位符

### 3. PhotoModal.tsx 修改
- 将 `<img>` 替换为 `<Image>`
- 由于是动态尺寸，使用 `fill` 或固定宽高比

### 4. BannerSlider.tsx 修改
- 将 `<img>` 替换为 `<Image>`
- 添加 `priority` 属性给首屏图片

### 注意事项
- 本地图片需要使用 `fill` 属性或明确的宽高
- 动态图片路径需要使用 `unoptimized` 或配置 `loader`
- 视频文件仍使用原生 `<video>` 标签
