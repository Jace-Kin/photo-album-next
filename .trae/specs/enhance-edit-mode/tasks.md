# Tasks
- [x] Task 1: 扩展 Zustand store 添加编辑状态管理
  - [x] 添加 hasUnsavedChanges 状态
  - [x] 添加 originalPhotos 快照用于撤销
  - [x] 添加 editedPhotos 用于追踪编辑中的照片
  - [x] 添加 saveChanges、undoChanges、markAsChanged 方法

- [x] Task 2: 创建照片写入 API
  - [x] 创建 PUT /api/photos 端点
  - [x] 实现 photos.json 文件写入功能
  - [x] 添加错误处理

- [x] Task 3: 创建文件上传 API
  - [x] 创建 POST /api/photos/upload 端点
  - [x] 支持图片(jpg, jpeg, png, gif, webp)和视频(mp4, webm, mov)上传
  - [x] 文件保存到 public/photos/ 目录
  - [x] 使用 sharp 读取图片元数据
  - [x] 更新 photos.json

- [x] Task 4: 安装拖拽库并实现照片排序
  - [x] 安装 @dnd-kit/core 和 @dnd-kit/sortable
  - [x] 修改 PhotoGrid 组件支持拖拽
  - [x] 实现拖拽排序逻辑

- [x] Task 5: 创建编辑模式控制按钮组件
  - [x] 创建 EditModeControls 组件
  - [x] 实现保存、撤销、关闭、上传按钮
  - [x] 添加修改状态提示

- [x] Task 6: 创建确认对话框组件
  - [x] 创建 ConfirmDialog 组件
  - [x] 处理退出编辑模式时的保存提示

- [x] Task 7: 创建上传编辑面板组件
  - [x] 创建 UploadEditPanel 组件
  - [x] 支持文件预览
  - [x] 支持编辑描述、标签等信息
  - [x] 连接上传 API

- [x] Task 8: 集成编辑模式到 Gallery 页面
  - [x] 修改 GalleryHeader 集成编辑控制按钮
  - [x] 连接所有编辑功能
  - [x] 实现保存到文件的完整流程
  - [x] 实现上传文件的完整流程

# Task Dependencies
- Task 3 依赖 Task 1
- Task 4 依赖 Task 1
- Task 5 依赖 Task 1
- Task 7 依赖 Task 3
- Task 8 依赖 Task 1, 2, 3, 4, 5, 6, 7
