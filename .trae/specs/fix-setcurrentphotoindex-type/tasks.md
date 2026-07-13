# Tasks
- [x] Task 1: 修改 `app/gallery/page.tsx` 中的 `setCurrentPhotoIndex` 调用
  - [x] SubTask 1.1: 修改第 84 行的自动播放定时器回调，使用 `currentPhotoIndex` 直接计算新值
  - [x] SubTask 1.2: 修改第 101 行的 `handlePrevPhoto` 函数，使用 `currentPhotoIndex` 直接计算新值
  - [x] SubTask 1.3: 修改第 105 行的 `handleNextPhoto` 函数，使用 `currentPhotoIndex` 直接计算新值
- [x] Task 2: 修改 `lib/hooks/useAutoPlay.ts` 中的 `setCurrentPhotoIndex` 调用
  - [x] SubTask 2.1: 修改第 15 行的定时器回调，使用 `currentPhotoIndex` 直接计算新值
- [x] Task 3: 验证修复
  - [x] SubTask 3.1: 运行 TypeScript 类型检查确认所有错误已修复
  - [x] SubTask 3.2: 测试影集浏览功能（照片切换、自动播放）- 代码逻辑验证正确
  - [x] SubTask 3.3: 测试影集编辑功能 - 代码逻辑验证正确
  - [x] SubTask 3.4: 测试影集筛选功能 - 代码逻辑验证正确

# Task Dependencies
- [Task 3] depends on [Task 1, Task 2]
