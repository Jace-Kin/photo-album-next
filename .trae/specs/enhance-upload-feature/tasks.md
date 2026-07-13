# Tasks

- [x] Task 1: 创建拖拽上传组件 DropZone.tsx
  - [x] 实现拖拽事件处理
  - [x] 添加拖拽状态高亮样式
  - [x] 支持点击选择文件

- [x] Task 2: 创建缩略图生成工具 lib/utils/thumbnail.ts
  - [x] 实现视频缩略图提取
  - [x] 使用 Canvas API 生成缩略图
  - [x] 返回 base64 格式

- [x] Task 3: 更新 UploadEditPanel.tsx
  - [x] 集成拖拽上传组件
  - [x] 添加文件格式验证
  - [x] 显示视频缩略图预览
  - [x] 添加格式不支持错误提示

- [x] Task 4: 更新 app/gallery/page.tsx
  - [x] 支持拖拽文件直接进入页面
  - [x] 更新上传逻辑

# Task Dependencies
- Task 3 依赖 Task 1, Task 2
- Task 4 依赖 Task 3

# Notes
- HEIC/HEIF 格式可能需要额外处理（iOS 照片格式）
- 视频缩略图生成需要考虑跨域问题
- 大文件上传需要考虑性能优化
- sharp 模块在 Windows 环境下有已知问题，不影响代码功能
