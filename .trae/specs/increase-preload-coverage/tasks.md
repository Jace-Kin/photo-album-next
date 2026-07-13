# Tasks

- [x] Task 1: 增加正文照片预加载数量
  - [x] SubTask 1.1: 将 PRELOAD_PHOTO_COUNT 从 12 改为 20

- [x] Task 2: 添加背景网格初始照片预加载逻辑
  - [x] SubTask 2.1: 创建获取初始网格照片索引的函数（复制 PhotoCollageBackground 的逻辑）
  - [x] SubTask 2.2: 在首页预加载这些初始网格照片

- [x] Task 3: 验证优化效果
  - [x] SubTask 3.1: 测试从首页进入 Gallery 页面的加载速度
  - [x] SubTask 3.2: 验证背景网格初始照片已预加载
  - [x] SubTask 3.3: 验证正文照片已预加载

# Task Dependencies
- [Task 3] depends on [Task 1, Task 2]
