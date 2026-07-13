# 深入调查瀑布流高度限制问题 Spec

## Why
用户反馈影集浏览页正文每一行照片高度都一样，就像被什么限制住一样，完全不是代码体现的瀑布流。需要深入调查是否有其他 CSS 或组件限制。

## What Changes
- 检查是否有其他 CSS 文件影响布局
- 检查是否有 Tailwind CSS 类覆盖高度
- 检查浏览器开发者工具中的实际渲染高度

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流布局组件
  - `app/globals.css` - 全局样式
  - `tailwind.config.ts` - Tailwind 配置

## ADDED Requirements

### Requirement: 瀑布流高度不受限制
系统 SHALL 显示高度明显不同的瀑布流布局，不受任何 CSS 限制。

#### Scenario: 高度差异可见
- **WHEN** 显示瀑布流时
- **THEN** 每张图片高度不同（100-400px）
- **AND** 不被任何 CSS 限制

## Investigation Notes

### 已检查的内容
1. ✅ `globals.css` 中 `.photo-card img` 的 `height: 100%` 已移除
2. ✅ `heightStyle` 包含 `height`, `minHeight`, `maxHeight`
3. ✅ `aspectRatio` 范围 0.5-2.0

### 需要检查的内容
1. 是否有其他 CSS 文件影响 `.photo-card` 或其子元素
2. 是否有 Tailwind CSS 的 `h-*` 类覆盖高度
3. 是否有 `flex` 或 `grid` 布局导致高度相同
4. 检查浏览器开发者工具中的计算样式

### 可能的问题
1. **Tailwind CSS 的 `flex-1` 可能导致列高度相同**
2. **`flex flex-col` 可能导致子元素高度被拉伸**
3. **可能有其他全局样式覆盖**
