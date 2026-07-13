# Checklist

## 图片占位数据
- [x] bannerMedia.ts 包含 blurDataURL 字段
- [x] 所有轮播图片都有低质量占位图

## Next.js Image 集成
- [x] BannerSlider 使用 Next.js Image 组件
- [x] 首张图片设置 priority
- [x] 配置正确的 sizes 属性
- [x] blur placeholder 正常工作

## 预加载策略
- [x] 首张图片优先加载
- [x] 后续图片懒加载
- [x] 预加载下一张图片

## 移动端优化
- [x] 移动端使用更小尺寸图片
- [x] 根据网络速度调整质量
- [x] 慢速网络延长轮播间隔

## 加载状态
- [x] 显示加载占位符
- [x] 过渡动画流畅
- [x] 加载指示器不影响视觉