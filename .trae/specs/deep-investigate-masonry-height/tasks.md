# Tasks

- [x] Task 1: 添加调试日志
  - [x] 在 usePhotosWithDimensions 中打印 aspectRatio 值
  - [x] 在 SortablePhotoCard 中打印 heightStyle 值

- [x] Task 2: 检查全局 CSS
  - [x] 检查 globals.css 是否有覆盖高度的样式
  - [x] 发现 `.photo-card img { height: 100% }` 覆盖了高度

- [x] Task 3: 修复问题
  - [x] 移除 `.photo-card img` 的 `height: 100%`
  - [x] 移除调试日志
  - [x] 验证视觉效果

# Task Dependencies
- Task 2, 3 依赖 Task 1

# Notes
- 根本原因：全局 CSS `.photo-card img { height: 100% }` 覆盖了高度样式
- 解决方案：移除 `height: 100%`，让图片高度由容器决定
