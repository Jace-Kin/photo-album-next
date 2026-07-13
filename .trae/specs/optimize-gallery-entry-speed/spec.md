# 优化影集浏览页加载速度 Spec

## Why
从首页点击"开启时光之旅"按钮进入影集浏览页时，用户需要等待较长时间才能看到页面内容。这是因为 Gallery 页面在数据加载完成前会显示全屏 loading 状态，导致用户感知到明显的延迟。

## What Changes
- 在首页预加载 Gallery 页面所需的照片数据
- 优化 Gallery 页面的初始渲染逻辑，避免全屏 loading 阻塞
- 利用 Zustand store 缓存预加载的数据
- 合并数据获取逻辑，减少网络请求

## Impact
- Affected specs: 无
- Affected code: 
  - `app/page.tsx` - 添加数据预加载逻辑
  - `app/gallery/page.tsx` - 优化加载状态处理
  - `lib/store.ts` - 添加照片数据缓存
  - `lib/hooks/usePhotos.ts` - 支持从缓存读取数据

## ADDED Requirements

### Requirement: 首页数据预加载
系统 SHALL 在首页加载时预加载 Gallery 页面所需的照片数据，存储到 Zustand store 中。

#### Scenario: 首页预加载数据
- **WHEN** 用户进入首页
- **THEN** 系统在后台静默加载照片数据并缓存到 store

#### Scenario: 预加载数据被 Gallery 页面使用
- **WHEN** 用户点击"开启时光之旅"按钮进入 Gallery 页面
- **THEN** Gallery 页面直接使用已缓存的数据，无需重新请求

### Requirement: Gallery 页面渐进式渲染
系统 SHALL 在 Gallery 页面实现渐进式渲染，避免全屏 loading 阻塞。

#### Scenario: 有缓存数据时立即渲染
- **WHEN** Gallery 页面加载时已有缓存数据
- **THEN** 立即渲染页面内容，不显示全屏 loading

#### Scenario: 无缓存数据时显示骨架屏
- **WHEN** Gallery 页面加载时没有缓存数据
- **THEN** 显示页面框架和骨架屏，而非全屏 loading

#### Scenario: 数据加载完成后平滑过渡
- **WHEN** 数据加载完成
- **THEN** 骨架屏平滑过渡为实际内容

### Requirement: 照片数据缓存管理
系统 SHALL 在 Zustand store 中管理照片数据的缓存状态。

#### Scenario: 缓存照片数据
- **WHEN** 照片数据加载成功
- **THEN** 将数据存储到 store 中并标记缓存状态

#### Scenario: 读取缓存数据
- **WHEN** 需要照片数据
- **THEN** 优先从 store 缓存读取，缓存不存在或过期时才发起网络请求

#### Scenario: 缓存失效处理
- **WHEN** 用户在编辑模式下保存更改
- **THEN** 刷新缓存数据以保持一致性
