# Tasks

- [x] Task 1: 修复 BannerSlider 中的 setState 渲染阶段调用错误
  - [x] SubTask 1.1: 将 onIndexChange 调用从 setCurrentIndex 回调中移出
  - [x] SubTask 1.2: 添加 useEffect 监听 currentIndex 变化
  - [x] SubTask 1.3: 在 useEffect 中安全地调用 onIndexChange

- [x] Task 2: 测试验证
  - [x] SubTask 2.1: 验证不再出现 setState 渲染错误
  - [x] SubTask 2.2: 验证补色效果仍然正确匹配背景图片

# Task Dependencies
- [Task 2] depends on [Task 1]
