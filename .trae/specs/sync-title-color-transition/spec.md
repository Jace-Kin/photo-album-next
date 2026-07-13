# 主副标题补色效果同步修复 Spec

## Why
影集首页主副标题的文字补色动态效果目前没有和同一帧对应的背景轮播照片同步，导致视觉上出现不协调的情况。当背景图片切换时，补色效果的更新存在延迟或不匹配的问题。

## What Changes
- 修复补色效果与背景图片切换的时序同步问题
- 添加补色效果的平滑过渡动画，与背景图片的淡入淡出动画协调
- 优化 DynamicColorTitle 组件的更新机制

## Impact
- Affected specs: 欢迎页面视觉体验
- Affected code: 
  - `components/welcome/DynamicColorTitle.tsx`
  - `app/page.tsx`
  - `components/welcome/BannerSlider.tsx`

## ADDED Requirements

### Requirement: 补色效果同步切换
系统 SHALL 确保主副标题的补色效果与当前显示的背景图片精确同步。

#### Scenario: 背景图片切换时补色同步
- **WHEN** 背景轮播图片开始切换（淡入淡出动画开始）
- **THEN** 补色效果应同步开始过渡到新图片对应的颜色
- **AND** 过渡动画时长应与背景图片的淡入淡出动画一致（1.5秒）

#### Scenario: 补色效果平滑过渡
- **WHEN** 从一张背景图片切换到另一张
- **THEN** 补色颜色应平滑渐变，而非突然跳变
- **AND** 用户不应察觉到补色与背景的不匹配

## MODIFIED Requirements

### Requirement: DynamicColorTitle 组件更新机制
组件需要在背景图片切换时提供平滑的颜色过渡效果。

**当前问题分析：**
1. `BannerSlider` 使用 `transition-opacity duration-1500` 实现1.5秒的淡入淡出
2. `onIndexChange` 在索引改变时立即触发
3. `DynamicColorTitle` 的 `mediaElement` 引用立即切换到新图片
4. 补色效果立即基于新图片计算，但背景仍在过渡中

**修复方案：**
1. 在 `DynamicColorTitle` 中添加颜色过渡动画
2. 使用 CSS transition 或 canvas 混合实现平滑的颜色渐变
3. 确保过渡时长与背景图片的 `duration-1500` (1.5秒) 匹配

## Technical Implementation Details

### 方案一：Canvas 双缓冲 + 透明度过渡（推荐）
1. 维护两个 canvas：一个显示当前补色，一个预渲染下一帧补色
2. 使用 CSS opacity 动画在两个 canvas 之间切换
3. 过渡时长设置为 1500ms

### 方案二：颜色插值过渡
1. 记录当前颜色状态和目标颜色状态
2. 使用 requestAnimationFrame 进行颜色插值
3. 在 1500ms 内完成从当前颜色到目标颜色的过渡

### 方案三：预计算 + 淡入淡出
1. 在图片切换前预计算下一张图片的补色
2. 使用 opacity 动画实现新旧补色的淡入淡出
3. 与背景图片的过渡动画同步
