# 修复 Listen1 CORS 跨域问题 Spec

## Why
Listen1 在普通网页环境中运行时，无法直接访问音乐平台 API（咪咕、网易云音乐等），因为这些 API 不允许跨域请求。在 Chrome 扩展环境中，扩展有权限绕过 CORS 限制，但在普通网页中需要通过代理服务器转发请求。

## What Changes
- 创建 Next.js API 路由作为代理服务器
- 修改 Listen1 的请求配置，将请求发送到本地代理

## Impact
- Affected code:
  - `app/api/listen1/[...path]/route.ts` - 新建 API 代理路由
  - `public/listen1/js/app.js` - 修改请求基础 URL

## ADDED Requirements

### Requirement: API 代理功能
系统应提供 API 代理功能，将 Listen1 的请求转发到目标音乐平台。

#### Scenario: 代理请求
- **WHEN** Listen1 发起 API 请求时
- **THEN** 请求应通过本地代理服务器转发到目标平台

### Requirement: 多平台支持
代理应支持多个音乐平台的 API 请求。

#### Scenario: 多平台代理
- **WHEN** 请求不同平台的 API 时
- **THEN** 代理应正确转发请求并返回响应

## Implementation Notes

### 需要代理的平台
- 网易云音乐: `music.163.com`
- 咪咕音乐: `music.migu.cn`
- QQ音乐: `y.qq.com`
- 酷狗音乐: `kugou.com`
- 酷我音乐: `kuwo.cn`
- 哔哩哔哩: `api.bilibili.com`
- 千千音乐: `taihe.com`

### 解决方案
1. 创建 Next.js API 路由 `/api/listen1/[...path]` 作为代理
2. 根据请求路径判断目标平台
3. 转发请求并返回响应
4. 修改 Listen1 的 axios 配置，使用本地代理 URL
