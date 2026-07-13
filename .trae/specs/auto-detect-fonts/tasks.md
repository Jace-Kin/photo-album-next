# Tasks
- [x] Task 1: 创建字体自动检测脚本
  - [x] SubTask 1.1: 创建 `scripts/generate-fonts.js` 脚本
  - [x] SubTask 1.2: 扫描 `public/fonts/` 目录获取字体文件
  - [x] SubTask 1.3: 根据文件名自动生成字体配置
  - [x] SubTask 1.4: 生成 `lib/fonts.ts` 文件

- [x] Task 2: 集成到构建流程
  - [x] SubTask 2.1: 在 `scripts/start-dev.js` 中添加字体生成调用
  - [x] SubTask 2.2: 在开发服务器启动前自动执行
  - [x] SubTask 2.3: 更新 `lib/fonts.ts` 导入生成的配置

- [x] Task 3: 验证效果
  - [x] SubTask 3.1: 添加新字体文件后自动生成配置
  - [x] SubTask 3.2: 确认字体正常加载

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 2]
