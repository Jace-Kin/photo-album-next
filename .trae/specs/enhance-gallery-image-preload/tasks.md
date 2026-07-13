# Tasks

- [x] Task 1: 扩展 Zustand store 添加 collagePhotos 缓存
  - [x] SubTask 1.1: 添加 collagePhotos 数组和 collagePhotosLoaded 状态
  - [x] SubTask 1.2: 添加 setCollagePhotos action

- [x] Task 2: 创建图片预加载 hook
  - [x] SubTask 2.1: 创建 useImagePreload hook
  - [x] SubTask 2.2: 实现图片预加载逻辑（支持优先级）
  - [x] SubTask 2.3: 返回预加载状态

- [x] Task 3: 创建 collagePhotos 预加载 hook
  - [x] SubTask 3.1: 创建 useCollagePhotos hook
  - [x] SubTask 3.2: 支持从 store 读取缓存
  - [x] SubTask 3.3: 加载成功后写入 store

- [x] Task 4: 在首页添加完整预加载逻辑
  - [x] SubTask 4.1: 预加载 collagePhotos 数据
  - [x] SubTask 4.2: 预加载照片图片（前 12 张）
  - [x] SubTask 4.3: 预加载背景照片图片

- [x] Task 5: 优化 Gallery 页面使用缓存
  - [x] SubTask 5.1: 使用 store 中的 collagePhotos
  - [x] SubTask 5.2: 移除 Gallery 页面的 collagePhotos 请求

- [x] Task 6: 验证优化效果
  - [x] SubTask 6.1: 测试从首页进入 Gallery 页面的加载速度
  - [x] SubTask 6.2: 验证图片从浏览器缓存加载
  - [x] SubTask 6.3: 验证所有功能正常

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 1]
- [Task 4] depends on [Task 2, Task 3]
- [Task 5] depends on [Task 1]
- [Task 6] depends on [Task 4, Task 5]
