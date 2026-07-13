# Tasks

- [x] Task 1: 扩展 DynamicColorTitle 组件 Props
  - [x] SubTask 1.1: 添加 overlayOpacity 参数（遮罩不透明度）
  - [x] SubTask 1.2: 添加 overlayColor 参数（遮罩颜色，可选）
  - [x] SubTask 1.3: 添加 overlayGradient 参数（渐变遮罩配置，可选）

- [x] Task 2: 修改补色计算算法
  - [x] SubTask 2.1: 实现基础遮罩叠加补色计算
  - [x] SubTask 2.2: 支持渐变遮罩的逐像素不透明度计算
  - [x] SubTask 2.3: 将遮罩参数添加到 useCallback 依赖项

- [x] Task 3: 更新调用方传递遮罩参数
  - [x] SubTask 3.1: 在 page.tsx 中定义遮罩配置
  - [x] SubTask 3.2: 将遮罩参数传递给 DynamicColorTitle 组件

- [x] Task 4: 测试验证
  - [x] SubTask 4.1: 验证补色效果与视觉背景匹配
  - [x] SubTask 4.2: 验证调整遮罩参数时补色同步更新
  - [x] SubTask 4.3: 验证渐变遮罩下各位置补色正确

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 1]
- [Task 4] depends on [Task 2, Task 3]
