# 优化预加载时序和一致性 Spec

## Why
当前预加载存在以下问题：
1. 首页资源和 Gallery 页面预加载同时进行，互相竞争带宽
2. `getInitialGridPhotoIndices` 使用随机数，每次调用结果不同，导致预加载的照片和实际显示的照片不一致
3. 没有明确的加载优先级，首页资源应该优先加载

## What Changes
- 确保首页资源优先加载完成
- 首页资源加载完成后再开始预加载 Gallery 页面资源
- 将网格照片索引存储到 store 中，确保预加载和实际显示使用相同的索引
- 添加预加载状态跟踪

## Impact
- Affected specs: increase-preload-coverage, enhance-gallery-image-preload
- Affected code: 
  - `lib/store.ts` - 添加网格照片索引缓存
  - `lib/utils/gridPhotos.ts` - 支持传入随机种子或返回索引
  - `app/page.tsx` - 优化预加载时序
  - `components/welcome/PhotoCollageBackground.tsx` - 使用 store 中的索引

## ADDED Requirements

### Requirement: 首页资源优先加载
系统 SHALL 确保首页资源优先加载完成后再预加载 Gallery 页面资源。

#### Scenario: 首页资源优先
- **WHEN** 用户进入首页
- **THEN** 系统优先加载首页资源（BannerSlider 图片/视频）
- **AND** 首页资源加载完成后才开始预加载 Gallery 页面资源

### Requirement: 预加载索引一致性
系统 SHALL 确保预加载的照片索引与 Gallery 页面实际显示的照片索引一致。

#### Scenario: 共享网格照片索引
- **WHEN** 生成网格照片索引
- **THEN** 将索引存储到 store 中
- **AND** Gallery 页面使用 store 中的索引

#### Scenario: 预加载正确的照片
- **WHEN** 首页预加载 Gallery 页面照片
- **THEN** 预加载的照片与 Gallery 页面实际显示的照片一致

### Requirement: 预加载状态跟踪
系统 SHALL 跟踪预加载状态。

#### Scenario: 跟踪预加载完成状态
- **WHEN** 预加载进行中
- **THEN** 系统跟踪哪些照片已完成预加载
