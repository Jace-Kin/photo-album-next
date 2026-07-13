# Tasks

- [x] Task 1: 创建 AI 服务基础设施
  - [x] 创建 `lib/ai/ollama.ts` Ollama 本地服务工具函数
  - [x] 创建 `app/api/ai/status/route.ts` 服务状态检测 API
  - [x] 创建 `app/api/ai/describe/route.ts` 描述生成 API
  - [x] 创建 `app/api/ai/tags/route.ts` 标签推荐 API

- [x] Task 2: 实现自动安装和启动功能
  - [x] 实现 Ollama 自动检测和启动
  - [x] 实现模型自动拉取

- [x] Task 3: 更新上传页面 AI 功能
  - [x] 修改 `components/editor/UploadEditPanel.tsx` 添加 AI 生成按钮
  - [x] 添加 AI 生成描述功能
  - [x] 添加 AI 生成标签功能
  - [x] 添加加载状态和错误处理
  - [x] 添加 AI 服务状态检测

- [x] Task 4: 更新编辑面板 AI 功能
  - [x] 修改 `components/editor/EditPanel.tsx` 添加 AI 开关按钮
  - [x] 添加 AI 生成描述功能
  - [x] 添加 AI 生成标签功能
  - [x] 添加加载状态和错误处理
  - [x] 添加 AI 服务状态检测

- [x] Task 5: 添加类型定义和配置
  - [x] 添加 AI 相关类型定义

- [ ] Task 6: 测试和验证
  - [ ] 测试 Ollama 自动安装功能
  - [ ] 测试上传时 AI 生成功能
  - [ ] 测试编辑时 AI 生成功能
  - [ ] 验证错误处理和加载状态
  - [ ] 验证安全性（无外部网络请求）

# Task Dependencies
- Task 2 依赖 Task 1
- Task 3 依赖 Task 1
- Task 4 依赖 Task 1
- Task 5 依赖 Task 1
- Task 6 依赖 Task 2, Task 3, Task 4, Task 5
