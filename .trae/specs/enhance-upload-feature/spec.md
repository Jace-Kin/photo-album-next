# 增强上传功能 Spec

## Why
当前上传功能只支持点击选择文件，需要增强为支持拖拽上传、自动生成缩略图，并完善视频和照片格式支持。

## What Changes
- 添加拖拽上传区域
- 为视频文件自动生成缩略图
- 支持常见图片格式（jpg, png, gif, webp, heic, heif）
- 支持常见视频格式（mp4, mov, avi, webm）
- 添加文件格式验证和错误提示

## Impact
- Affected code:
  - `components/editor/UploadEditPanel.tsx` - 添加拖拽上传区域
  - `components/editor/DropZone.tsx` - 新建拖拽上传区域组件
  - `lib/utils/thumbnail.ts` - 新建缩略图生成工具
  - `app/gallery/page.tsx` - 更新上传逻辑

## ADDED Requirements

### Requirement: 拖拽上传
系统应支持拖拽文件到指定区域进行上传。

#### Scenario: 拖拽文件到上传区域
- **WHEN** 用户拖拽文件到拖拽区域
- **THEN** 显示拖拽高亮效果
- **AND** 释放文件后打开上传编辑面板

#### Scenario: 拖拽多个文件
- **WHEN** 用户拖拽多个文件
- **THEN** 只处理第一个文件并提示用户

### Requirement: 自动生成缩略图
系统应为视频文件自动生成缩略图。

#### Scenario: 视频文件缩略图
- **WHEN** 用户上传视频文件
- **THEN** 自动从视频第一帧生成缩略图预览

#### Scenario: 图片文件预览
- **WHEN** 用户上传图片文件
- **THEN** 直接显示图片预览

### Requirement: 格式支持验证
系统应验证上传文件的格式。

#### Scenario: 支持的图片格式
- **WHEN** 用户上传 jpg, png, gif, webp, heic, heif 格式文件
- **THEN** 允许上传并显示预览

#### Scenario: 支持的视频格式
- **WHEN** 用户上传 mp4, mov, avi, webm 格式文件
- **THEN** 允许上传并生成缩略图

#### Scenario: 不支持的格式
- **WHEN** 用户上传不支持的格式
- **THEN** 显示错误提示并拒绝上传

## MODIFIED Requirements

### Requirement: 上传编辑面板
更新上传编辑面板以支持拖拽上传。

```tsx
// 新增拖拽区域组件
<DropZone 
  onFileDrop={handleFileDrop}
  supportedFormats={supportedFormats}
/>
```

## Implementation Notes

### 1. 拖拽上传组件 (DropZone.tsx)
- 监听 dragenter, dragover, dragleave, drop 事件
- 显示拖拽状态高亮
- 支持点击和拖拽两种方式

### 2. 视频缩略图生成 (lib/utils/thumbnail.ts)
- 使用 HTML5 Video API 提取视频第一帧
- 使用 Canvas API 生成缩略图
- 返回 base64 格式的缩略图

### 3. 格式验证
- 图片格式: image/jpeg, image/png, image/gif, image/webp, image/heic, image/heif
- 视频格式: video/mp4, video/quicktime, video/x-msvideo, video/webm
