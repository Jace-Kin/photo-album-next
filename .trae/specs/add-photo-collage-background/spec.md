# 欢迎文字背景照片拼合功能 Spec

## Why
为影集浏览页欢迎文字区域添加动态照片拼合背景，提升视觉吸引力和个性化体验。

## What Changes
- 将欢迎文字容器背景设置为透明
- 创建照片拼合背景组件，显示所有照片的拼合效果
- 实现 API 端点生成照片拼合图
- 实现文件监听机制，动态更新拼合背景

## Impact
- Affected code: `components/welcome/TypingAnimation.tsx`, `app/gallery/page.tsx`
- New files: `components/welcome/PhotoCollageBackground.tsx`, `app/api/collage/route.ts`

## ADDED Requirements

### Requirement: 透明文字容器
欢迎文字容器背景 SHALL 设置为透明，以显示底层的照片拼合背景。

#### Scenario: 文字容器显示
- **WHEN** 用户进入影集浏览页
- **THEN** 欢迎文字容器背景透明
- **AND** 文字清晰可读

### Requirement: 照片拼合背景
欢迎文字区域 SHALL 显示由所有照片拼合而成的背景图。

#### Scenario: 拼合背景显示
- **WHEN** 用户进入影集浏览页
- **THEN** 欢迎文字区域底部显示照片拼合背景
- **AND** 拼合背景尺寸与文字容器完全一致
- **AND** 拼合样式大气美观（采用网格布局，圆角边框，微妙阴影）

### Requirement: 动态更新拼合背景
当照片文件夹发生变化时，拼合背景 SHALL 自动更新。

#### Scenario: 照片添加
- **WHEN** 用户向 photos 文件夹添加新照片
- **THEN** 拼合背景自动重新生成并更新显示

#### Scenario: 照片删除
- **WHEN** 用户从 photos 文件夹删除照片
- **THEN** 拼合背景自动重新生成并更新显示

## Technical Implementation

### 拼合样式设计
采用响应式网格布局：
- 桌面端：5-6 列网格
- 移动端：3-4 列网格
- 每张照片等比缩放，圆角 4px
- 照片间距 2px
- 整体添加微妙的渐变遮罩，确保文字可读

### API 设计
```
GET /api/collage
- 读取 photos 文件夹中的所有照片
- 生成拼合图并返回 base64 或缓存路径
- 支持缓存机制提升性能
```

### 文件监听
使用 Next.js 的 API 路由配合客户端轮询或 WebSocket 实现动态更新检测。
