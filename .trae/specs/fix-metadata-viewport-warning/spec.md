# 修复 Next.js 元数据和 Favicon 警告 Spec

## Why
Next.js 15+ 要求 `viewport` 元数据使用独立的 `viewport` 导出，而不是放在 `metadata` 中。同时缺少 favicon.ico 文件导致 404 错误。

## What Changes
- 将 `viewport` 从 `metadata` 中移出，使用独立的 `viewport` 导出
- 添加 favicon.ico 文件

## Impact
- Affected code: 
  - `app/layout.tsx` - metadata 和 viewport 导出
  - `public/` - favicon.ico 文件

## ADDED Requirements

### Requirement: Viewport 导出规范
系统应使用 Next.js 15+ 推荐的 viewport 导出方式。

#### Scenario: Viewport 导出
- **WHEN** 应用加载时
- **THEN** viewport 配置使用独立的 `viewport` 导出，不再产生警告

### Requirement: Favicon 文件
系统应提供 favicon.ico 文件。

#### Scenario: Favicon 加载
- **WHEN** 浏览器请求 favicon.ico
- **THEN** 返回有效的 favicon 文件，不再产生 404 错误

## Implementation Notes
- 使用 `export const viewport: Viewport = { ... }` 替代 metadata 中的 viewport
- 创建简单的 SVG favicon 或使用现有图片生成 favicon
