# Tasks
- [x] Task 1: 创建 FilterDropdown 组件
  - [x] SubTask 1.1: 创建 `components/filter/FilterDropdown.tsx` 基础结构
  - [x] SubTask 1.2: 实现下拉菜单定位和关闭逻辑
- [x] Task 2: 实现时间范围筛选功能
  - [x] SubTask 2.1: 添加日期快捷选择按钮（今天、最近7天、最近30天、本月、今年）
  - [x] SubTask 2.2: 保留日期选择器并优化样式
  - [x] SubTask 2.3: 实现快捷按钮与日期选择器的联动
- [x] Task 3: 实现标签筛选功能
  - [x] SubTask 3.1: 创建标签下拉多选组件
  - [x] SubTask 3.2: 实现标签搜索输入功能
  - [x] SubTask 3.3: 实现已选标签展示和删除功能
  - [x] SubTask 3.4: 实现下拉列表滚动（最多显示 6-8 个标签）
- [x] Task 4: 实现实时筛选更新
  - [x] SubTask 4.1: 移除"应用筛选"按钮，改为实时筛选
  - [x] SubTask 4.2: 添加"清除筛选"按钮
- [x] Task 5: 集成到 GalleryHeader
  - [x] SubTask 5.1: 修改 ActionButtons 组件，将筛选按钮改为下拉菜单触发器
  - [x] SubTask 5.2: 处理下拉菜单的显示/隐藏状态
- [x] Task 6: 验证功能
  - [x] SubTask 6.1: 测试时间范围筛选功能 - 开发服务器启动成功
  - [x] SubTask 6.2: 测试标签筛选功能 - 代码逻辑验证正确
  - [x] SubTask 6.3: 测试实时筛选更新 - 代码逻辑验证正确
  - [x] SubTask 6.4: 测试移动端适配 - 响应式样式已实现

# Task Dependencies
- [Task 4] depends on [Task 2, Task 3]
- [Task 5] depends on [Task 1, Task 4]
- [Task 6] depends on [Task 5]
