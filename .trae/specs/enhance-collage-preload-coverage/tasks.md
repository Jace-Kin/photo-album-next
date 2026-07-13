# Tasks

- [x] Task 1: 增加 PhotoCollageBackground 组件预加载数量
  - [x] 将 PRELOAD_COUNT 从 4 增加到 20
  - [x] 确保 PRELOAD_COUNT 覆盖初始显示 + 第一轮轮播

- [x] Task 2: 优化首页预加载数量
  - [x] 增加网格照片预加载数量（PRELOAD_PHOTO_COUNT 从 20 增加到 30）
  - [x] 添加 PRELOAD_CAROUSEL_COUNT = 15 用于预加载第一轮轮播照片
  - [x] 确保预加载覆盖第一轮轮播所需照片

- [x] Task 3: 验证优化效果
  - [x] 测试从首页进入 Gallery 页面的加载体验
  - [x] 验证第一轮轮播照片已预加载

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 1, Task 2
