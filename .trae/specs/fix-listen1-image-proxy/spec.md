# 修复 Listen1 图片加载被跟踪保护阻止 Spec

## Why
浏览器的 Tracking Prevention（跟踪保护）功能阻止了对第三方图片资源（如 QQ 音乐的 `qpic.y.qq.com`）的访问，导致图片无法正常显示。需要通过图片代理来绕过这个限制。

## What Changes
- 扩展现有 API 代理支持图片资源代理
- 修改 Listen1 图片 URL 加载逻辑

## Impact
- Affected code:
  - `app/api/listen1/route.ts` - 扩展支持图片代理
  - `public/listen1/js/app.js` - 添加图片 URL 代理处理

## ADDED Requirements

### Requirement: 图片代理功能
系统应支持图片资源的代理加载，绕过浏览器的跟踪保护限制。

#### Scenario: 图片加载
- **WHEN** Listen1 加载第三方图片资源时
- **THEN** 图片应通过本地代理加载，避免被浏览器阻止

## Implementation Notes

### 问题分析
浏览器的 Tracking Prevention 功能会阻止来自第三方域的资源加载，特别是：
- QQ 音乐图片: `qpic.y.qq.com`
- 其他音乐平台的图片 CDN

### 解决方案
1. 扩展现有 API 代理支持图片资源
2. 在 Listen1 中拦截图片 URL，通过代理加载
