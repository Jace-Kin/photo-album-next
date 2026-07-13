# Tasks
- [x] Task 1: API 端获取照片尺寸信息
  - [x] SubTask 1.1: 安装 image-size 或 sharp 库用于读取照片尺寸（已使用项目中的 sharp）
  - [x] SubTask 1.2: 修改 `/api/collage` 端点，返回照片的宽度、高度信息
  - [x] SubTask 1.3: 添加照片方向判断逻辑（横向/竖向/正方形）

- [x] Task 2: 前端智能网格分配
  - [x] SubTask 2.1: 增加网格列数（8列）
  - [x] SubTask 2.2: 根据照片宽高比动态计算 span 类
  - [x] SubTask 2.3: 竖向照片分配 col-span-1，横向照片分配 col-span-2
  - [x] SubTask 2.4: 更新 GRID_CONFIG 和相关逻辑

- [x] Task 3: 验证效果
  - [x] SubTask 3.1: 确认照片根据方向正确分配网格大小
  - [x] SubTask 3.2: 确认照片在网格中完整展示
  - [x] SubTask 3.3: 确认轮播功能正常
  - [x] SubTask 3.4: 确认整体视觉效果美观

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 2]
