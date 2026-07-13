# 首页轮播使用说明

## 概述

首页轮播组件 (`BannerSlider`) 已升级支持图片和视频混合轮播，同时补色效果组件 (`DynamicColorTitle`) 也已优化，支持实时抓取视频每帧的像素颜色并计算补色。

## 如何添加视频到轮播

### 1. 准备视频文件

将视频文件放置在 `public/videos/` 目录下：

```
public/
  videos/
    video1.mp4
    video1-poster.jpg  (可选封面图)
    video2.mp4
```

### 2. 修改轮播配置

编辑 `components/welcome/BannerSlider.tsx` 文件中的 `BANNER_MEDIA` 数组：

```typescript
const BANNER_MEDIA: MediaItem[] = [
  // 图片项
  { type: 'image', src: '/photos/photo1.jpg' },
  { type: 'image', src: '/photos/photo2.jpg' },
  
  // 视频项
  { 
    type: 'video', 
    src: '/videos/video1.mp4',
    poster: '/videos/video1-poster.jpg'  // 可选封面
  },
  
  // 混合使用
  { type: 'image', src: '/photos/photo3.jpg' },
  { 
    type: 'video', 
    src: '/videos/video2.mp4'
  },
]
```

### 3. MediaItem 接口说明

```typescript
interface MediaItem {
  type: 'image' | 'video'  // 媒体类型
  src: string              // 媒体文件路径
  poster?: string          // 视频封面图（可选）
}
```

## 视频格式和尺寸要求

### 支持的视频格式

| 格式 | 兼容性 | 推荐度 |
|------|--------|--------|
| MP4 (H.264) | 所有现代浏览器 | ⭐⭐⭐⭐⭐ |
| WebM (VP9) | Chrome, Firefox | ⭐⭐⭐⭐ |
| MOV | Safari, iOS | ⭐⭐⭐ |

### 推荐视频规格

- **分辨率**: 1920x1080 (1080p) 或 1280x720 (720p)
- **帧率**: 24fps 或 30fps
- **码率**: 2-5 Mbps
- **时长**: 建议 10-30 秒（太长会影响加载速度）
- **音频**: 可包含但会自动静音播放

### 视频优化建议

1. **压缩视频**: 使用 FFmpeg 或 HandBrake 压缩视频
   ```bash
   ffmpeg -i input.mp4 -c:v libx264 -crf 23 -preset medium output.mp4
   ```

2. **生成封面图**: 
   ```bash
   ffmpeg -i video.mp4 -ss 00:00:01 -vframes 1 poster.jpg
   ```

3. **提供多种格式**: 兼容不同浏览器
   ```html
   <!-- 浏览器会自动选择支持的格式 -->
   <source src="video.mp4" type="video/mp4">
   <source src="video.webm" type="video/webm">
   ```

## 性能优化建议

### 1. 视频预加载

视频会自动预加载，但可以设置封面图提升用户体验：

```typescript
{ 
  type: 'video', 
  src: '/videos/video1.mp4',
  poster: '/videos/video1-poster.jpg'  // 加载时显示封面
}
```

### 2. 视频数量控制

建议轮播中视频数量不超过 3 个，避免：
- 过多内存占用
- 页面加载变慢
- 浏览器性能下降

### 3. 视频时长

建议单个视频时长控制在 10-30 秒：
- 短视频加载更快
- 循环播放更自然
- 减少内存占用

### 4. 补色效果性能

补色效果已针对视频进行优化：
- 使用 `requestVideoFrameCallback` API（如果支持）
- 智能缓存背景像素数据
- 只在内容变化时更新缓存

## 补色效果说明

### 工作原理

1. **实时像素抓取**: 每帧从当前轮播内容（图片/视频）抓取文字对应位置的像素颜色
2. **补色计算**: 使用公式 `(255-R, 255-G, 255-B)` 计算精确补色
3. **平滑过渡**: 轮播切换时补色效果同步过渡

### 视频帧同步

对于视频内容，系统会：
- 优先使用 `requestVideoFrameCallback` API（Chrome 83+）
- 回退使用 `requestAnimationFrame`
- 每帧重新计算补色效果

## 常见问题

### Q: 视频无法播放？

A: 检查以下项：
1. 视频格式是否支持（推荐 MP4 H.264）
2. 视频路径是否正确
3. 浏览器是否允许自动播放（需要静音）

### Q: 补色效果闪烁？

A: 已通过以下优化消除闪烁：
1. 双缓冲渲染机制
2. 移除 opacity 过渡
3. 确保第一帧渲染完成后再显示

### Q: 视频加载慢？

A: 建议：
1. 压缩视频文件大小
2. 使用 CDN 加速
3. 添加封面图提升体验

## 示例配置

```typescript
// 完整示例：混合图片和视频
const BANNER_MEDIA: MediaItem[] = [
  // 开场图片
  { type: 'image', src: '/photos/cover.jpg' },
  
  // 成长视频
  { 
    type: 'video', 
    src: '/videos/growth.mp4',
    poster: '/videos/growth-poster.jpg'
  },
  
  // 更多照片
  { type: 'image', src: '/photos/photo1.jpg' },
  { type: 'image', src: '/photos/photo2.jpg' },
  
  // 另一个视频
  { 
    type: 'video', 
    src: '/videos/birthday.mp4'
  },
  
  // 结尾照片
  { type: 'image', src: '/photos/end.jpg' },
]
```
