# Tasks

- [x] Task 1: 扩展 Zustand store 添加照片数据缓存功能
  - [x] SubTask 1.1: 在 store 中添加 photos 数组和相关状态字段
  - [x] SubTask 1.2: 添加 setPhotos、setPhotosLoading 等 action
  - [x] SubTask 1.3: 添加缓存状态标识 photosLoaded

- [x] Task 2: 修改 usePhotos hook 支持缓存读写
  - [x] SubTask 2.1: 添加从 store 读取缓存数据的逻辑
  - [x] SubTask 2.2: 加载成功后将数据写入 store 缓存
  - [x] SubTask 2.3: 支持跳过已有缓存的重复加载

- [x] Task 3: 在首页添加数据预加载逻辑
  - [x] SubTask 3.1: 在首页组件中调用 usePhotos 预加载数据
  - [x] SubTask 3.2: 确保预加载不影响首页渲染性能

- [x] Task 4: 优化 Gallery 页面加载体验
  - [x] SubTask 4.1: 移除全屏 loading 阻塞，改为骨架屏或渐进式渲染
  - [x] SubTask 4.2: 优先使用 store 缓存数据
  - [x] SubTask 4.3: 保留错误状态处理和重试功能

- [x] Task 5: 验证优化效果
  - [x] SubTask 5.1: 测试从首页进入 Gallery 页面的加载速度
  - [x] SubTask 5.2: 验证所有功能正常工作
  - [x] SubTask 5.3: 确认无缓存时的降级体验

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 1]
- [Task 4] depends on [Task 1, Task 2]
- [Task 5] depends on [Task 3, Task 4]
