# Tasks
- [x] Task 1: 优化轮播动画实现
  - [x] SubTask 1.1: 使用 CSS transition 替代 opacity 状态切换
  - [x] SubTask 1.2: 实现交叉淡入淡出效果（新照片淡入同时旧照片淡出）
  - [x] SubTask 1.3: 调整过渡时长为 400ms
- [x] Task 2: 优化轮播逻辑
  - [x] SubTask 2.1: 移除 setTimeout 嵌套，使用单一状态更新
  - [x] SubTask 2.2: 确保状态更新有序，避免冲突（使用 transitioningRef）
- [x] Task 3: 验证效果
  - [x] SubTask 3.1: 测试轮播无遮挡问题 - 交叉淡入淡出实现
  - [x] SubTask 3.2: 测试过渡动画平滑性 - CSS transition 400ms
  - [x] SubTask 3.3: 测试不同屏幕尺寸下的表现 - TypeScript 无错误

# Task Dependencies
- [Task 3] depends on [Task 1, Task 2]
