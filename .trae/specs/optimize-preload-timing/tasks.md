# Tasks

- [x] Task 1: 扩展 store 存储网格照片索引
  - [x] SubTask 1.1: 添加 gridPhotoIndices 数组
  - [x] SubTask 1.2: 添加 setGridPhotoIndices action

- [x] Task 2: 修改网格照片索引生成逻辑
  - [x] SubTask 2.1: 修改 generateGridCells 函数支持返回索引
  - [x] SubTask 2.2: 在首页生成索引并存储到 store
  - [x] SubTask 2.3: PhotoCollageBackground 使用 store 中的索引

- [x] Task 3: 优化首页预加载时序
  - [x] SubTask 3.1: 添加首页资源加载完成状态
  - [x] SubTask 3.2: 等待首页资源加载完成后再预加载 Gallery 页面资源
  - [x] SubTask 3.3: 使用 store 中的索引预加载正确的照片

- [x] Task 4: 验证优化效果
  - [x] SubTask 4.1: 测试首页资源优先加载
  - [x] SubTask 4.2: 验证预加载照片与实际显示一致
  - [x] SubTask 4.3: 测试进入 Gallery 页面无延迟

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 1, Task 2]
- [Task 4] depends on [Task 3]
