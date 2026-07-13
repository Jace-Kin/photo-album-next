# 增强背景网格照片预加载覆盖范围 Spec

## Why
当前首页预加载的照片数量不够覆盖第一轮轮播所需的照片，导致进入影集浏览页后部分照片加载缓慢，影响用户体验。

## What Changes
- 增加首页预加载数量，覆盖初始显示 + 第一轮轮播所需的照片
- 增加 PhotoCollageBackground 组件内部的预加载数量
- 优化预加载策略，确保关键照片优先加载

## Impact
- Affected code: 
  - `app/page.tsx` - 首页预加载逻辑
  - `components/welcome/PhotoCollageBackground.tsx` - PRELOAD_COUNT 常量

## ADDED Requirements

### Requirement: 充足的预加载数量
系统应预加载足够数量的照片，覆盖初始显示和第一轮轮播。

#### Scenario: 初始显示照片
- **WHEN** 用户进入影集浏览页
- **THEN** 背景网格初始照片已预加载完成

#### Scenario: 第一轮轮播照片
- **WHEN** 背景网格开始第一轮轮播
- **THEN** 轮播所需的照片已预加载完成

### Requirement: 预加载优先级
系统应优先预加载初始显示的照片。

#### Scenario: 优先级加载
- **WHEN** 执行预加载
- **THEN** 初始显示照片优先加载，轮播照片次之

## Implementation Notes
- 网格有 10 列 × 3 行 = 约 20 个单元格（考虑 colSpan）
- 初始显示约 20 张照片
- 第一轮轮播每次 3 张，轮播间隔 700ms，5 秒内约 15 张
- 总计预加载约 35-40 张照片
- PRELOAD_COUNT 从 4 增加到 20
- 首页预加载数量适当增加
