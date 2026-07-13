# Tasks

- [x] Task 1: 创建统一预加载管理器
  - [x] 创建 lib/utils/preloadManager.ts
  - [x] 实现预加载队列
  - [x] 实现优先级排序
  - [x] 实现并发控制

- [x] Task 2: 优化 useImagePreload hook
  - [x] 集成预加载管理器
  - [x] 添加网络状况检测
  - [x] 添加错误处理和重试

- [x] Task 3: 优化首页预加载策略
  - [x] 使用新的预加载管理器
  - [x] 实现 LCP 优先预加载
  - [x] 添加预加载状态监控

- [ ] Task 4: 优化 Gallery 页面预加载策略
  - [ ] 使用新的预加载管理器
  - [ ] 实现首屏照片优先预加载
  - [ ] 实现相邻照片预加载

- [ ] Task 5: 性能验收
  - [ ] 运行 Lighthouse 测试
  - [ ] 验证 FCP < 1.5s
  - [ ] 验证 LCP < 2.5s
  - [ ] 验证 CLS < 0.1
  - [ ] 生成验收报告

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 2
- Task 4 依赖 Task 2
- Task 5 依赖 Task 3, Task 4

# Notes
- 需要考虑 Service Worker 缓存策略（可选）
- 需要考虑内存限制，避免预加载过多图片
- 需要考虑用户离开页面时取消预加载
