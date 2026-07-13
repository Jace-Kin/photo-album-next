# Tasks

- [x] Task 1: 为 BannerMedia 添加 blurDataURL
  - [x] 为每张轮播图片生成低质量占位图
  - [x] 更新 `lib/constants/bannerMedia.ts` 添加 blurDataURL 字段
  - [x] 创建生成 blurDataURL 的脚本

- [x] Task 2: 重构 BannerSlider 使用 Next.js Image
  - [x] 替换原生 img 标签为 Next.js Image 组件
  - [x] 添加 priority 属性给首张图片
  - [x] 配置 sizes 和 quality 属性
  - [x] 实现 blur placeholder

- [x] Task 3: 实现预加载策略
  - [x] 首张图片优先加载
  - [x] 后续图片懒加载
  - [x] 预加载下一张图片

- [x] Task 4: 添加移动端优化
  - [x] 检测移动设备
  - [x] 检测网络速度
  - [x] 动态调整图片质量
  - [x] 移动端使用更小尺寸图片

- [x] Task 5: 添加加载状态反馈
  - [x] 添加骨架屏或渐变占位
  - [x] 添加加载进度指示器
  - [x] 优化过渡动画

# Task Dependencies
- [Task 2] depends on [Task 1]
- [Task 3] depends on [Task 2]
- [Task 4] depends on [Task 2]
- [Task 5] depends on [Task 2]