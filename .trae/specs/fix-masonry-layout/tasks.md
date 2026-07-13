# Tasks

- [x] Task 1: 调查瀑布流布局问题
  - [x] 检查 PhotoGrid.tsx 的 CSS 布局
  - [x] 检查 aspectRatio 是否正确应用
  - [x] 检查 displayHeight 计算逻辑

- [x] Task 2: 修复瀑布流布局
  - [x] 确保图片高度随机化生效
  - [x] 确保瀑布流分配算法正确
  - [x] 验证视觉效果

# Task Dependencies
- Task 2 依赖 Task 1

# Notes
- 瀑布流布局应该每列高度不同
- 图片应该按最短列优先分配
- 问题原因：CSS aspectRatio 属性在 flex 布局中可能不生效，改用固定高度
