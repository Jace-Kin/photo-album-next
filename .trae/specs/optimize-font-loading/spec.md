# 优化本地字体加载延迟 Spec

## Why
项目中所有本地字体加载存在延迟，导致页面首次渲染时文字显示后备字体，影响视觉效果。需要建立可扩展的字体加载优化方案，确保现有字体和后续新增字体都能获得加载优化。

## What Changes
- 创建可扩展的字体配置系统
- 使用 Next.js `next/font/local` 优化本地字体加载
- 支持后续新增字体的自动优化

## Impact
- Affected code: 
  - `app/layout.tsx`
  - `app/globals.css`
  - 新增字体配置文件

## ADDED Requirements
### Requirement: 可扩展的字体加载优化
系统应提供可扩展的字体加载配置，支持后续新增字体的自动优化。

#### Scenario: 页面首次加载
- **WHEN** 用户首次访问页面
- **THEN** 所有本地字体应已预加载或快速加载完成

#### Scenario: 新增字体
- **WHEN** 开发者添加新的本地字体
- **THEN** 只需在配置中添加字体信息即可自动获得加载优化

## Implementation Notes
- 创建 `lib/fonts.ts` 统一管理所有字体配置
- 使用 Next.js `next/font/local` API 加载字体
- 提供简单的配置接口，后续新增字体只需添加配置项
- 预加载关键字体（字趣奇妙物语等欢迎页使用的字体）
