# Tasks
- [x] Task 1: 创建可扩展的字体配置系统
  - [x] SubTask 1.1: 创建 `lib/fonts.ts` 字体配置文件
  - [x] SubTask 1.2: 使用 next/font/local 加载所有本地字体
  - [x] SubTask 1.3: 配置关键字体预加载
  - [x] SubTask 1.4: 在 layout.tsx 中应用字体配置

- [x] Task 2: 清理旧配置
  - [x] SubTask 2.1: 移除 globals.css 中的 @font-face 定义
  - [x] SubTask 2.2: 更新 CSS 变量引用

- [x] Task 3: 验证效果
  - [x] SubTask 3.1: 确认所有字体加载延迟减少
  - [x] SubTask 3.2: 确认无字体闪烁问题
  - [x] SubTask 3.3: 确认新增字体配置流程简单

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 2]
