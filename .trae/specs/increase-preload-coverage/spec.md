# 增强图片预加载覆盖范围 Spec

## Why
当前首页预加载的图片数量不够，导致进入 Gallery 页面后：
1. 欢迎文字背景网格中初始显示的照片没有被完全预加载
2. 正文照片预加载数量（12张）不足以覆盖首屏显示
3. 用户进入 Gallery 页面时仍需等待部分图片加载

## What Changes
- 增加正文照片预加载数量从 12 张到 20 张
- 预加载欢迎文字背景网格初始显示的所有照片
- 确保预加载逻辑与 Gallery 页面实际显示的照片一致

## Impact
- Affected specs: enhance-gallery-image-preload
- Affected code: 
  - `app/page.tsx` - 增加预加载数量，添加网格初始照片预加载
  - `lib/hooks/useCollagePhotos.ts` - 添加获取初始网格照片的方法

## ADDED Requirements

### Requirement: 预加载背景网格初始照片
系统 SHALL 在首页预加载 Gallery 页面背景网格初始显示的所有照片。

#### Scenario: 预加载初始网格照片
- **WHEN** 用户在首页时
- **THEN** 系统预加载背景网格初始显示的所有照片（约 15-20 张）

#### Scenario: 进入 Gallery 页面背景立即可见
- **WHEN** 用户进入 Gallery 页面
- **THEN** 背景网格初始照片从浏览器缓存加载，无需网络请求

### Requirement: 增加正文照片预加载数量
系统 SHALL 预加载更多正文照片。

#### Scenario: 预加载 20 张正文照片
- **WHEN** 用户在首页时
- **THEN** 系统预加载前 20 张正文照片

#### Scenario: 首屏照片立即可见
- **WHEN** 用户进入 Gallery 页面
- **THEN** 首屏显示的照片已预加载完成
