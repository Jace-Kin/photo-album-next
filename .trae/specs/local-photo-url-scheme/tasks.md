# Tasks

- [x] Task 1: 更新 next.config.ts 启用图片优化
  - [x] 移除 `unoptimized: true`
  - [x] 添加图片格式配置（AVIF, WebP）
  - [x] 配置设备尺寸和图片尺寸

- [x] Task 2: 优化 PhotoGrid.tsx
  - [x] 将 `<img>` 替换为 `<Image>` 组件
  - [x] 添加 `sizes` 属性
  - [x] 配置懒加载和占位符

- [x] Task 3: 优化 PhotoModal.tsx
  - [x] 将 `<img>` 替换为 `<Image>` 组件
  - [x] 使用 `fill` 属性处理动态尺寸
  - [x] 保持视频使用原生标签

- [x] Task 4: 优化 BannerSlider.tsx
  - [x] 保持原生 `<img>` 标签（需要 ref 提取颜色）

- [x] Task 5: 优化 MasonryLayout.tsx
  - [x] 将 `<img>` 替换为 `<Image>` 组件
  - [x] 修复 TypeScript 错误

# Task Dependencies
- Task 2, 3, 4, 5 依赖 Task 1 完成

# Notes
- 本地图片使用 `fill` 属性时需要父容器有明确的定位
- BannerSlider 保持使用原生 img 标签，因为它需要获取图片元素引用来提取颜色
- 视频文件保持使用原生 `<video>` 标签
- 构建成功无错误
