# Tasks

- [ ] Task 1: 增强状态检测和提示
  - [ ] 修改 EditPanel.tsx 始终显示 AI 按钮
  - [ ] 添加 AI 状态提示（未安装/安装中/可用）
  - [ ] 修改 UploadEditPanel.tsx 同样处理

- [ ] Task 2: 添加一键安装功能
  - [ ] 创建 `app/api/ai/install/route.ts` 安装 API
  - [ ] 更新 `lib/ai/ollama.ts` 添加安装函数
  - [ ] 实现自动下载和安装逻辑

- [ ] Task 3: 优化用户体验
  - [ ] 添加安装进度提示
  - [ ] 添加模型下载进度
  - [ ] 安装完成后自动刷新状态

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 2
