# 优化影集首页和浏览页完全响应式布局 Spec

## Why
当前布局在某些屏幕尺寸下可能不够理想，需要全面优化响应式设计，确保在各种设备上都有良好的用户体验。

## What Changes
- 首页：优化标题、描述、按钮的响应式布局
- 浏览页：优化欢迎区域、背景网格、照片网格的响应式布局
- 背景网格：根据屏幕尺寸调整列数和行数

## Impact
- Affected code: 
  - `app/page.tsx` - 首页响应式布局
  - `app/gallery/page.tsx` - 浏览页响应式布局
  - `components/welcome/PhotoCollageBackground.tsx` - 背景网格响应式
  - `components/welcome/TypingAnimation.tsx` - 打字动画响应式
  - `lib/utils/gridPhotos.ts` - 网格生成逻辑

## ADDED Requirements

### Requirement: 首页响应式布局
系统应确保首页在各种屏幕尺寸下都有良好的布局。

#### Scenario: 移动端首页
- **WHEN** 屏幕宽度 < 640px
- **THEN** 标题、描述、按钮适当缩小，间距合理

#### Scenario: 平板首页
- **WHEN** 屏幕宽度 640px - 1024px
- **THEN** 布局适中，元素大小合适

#### Scenario: 桌面首页
- **WHEN** 屏幕宽度 > 1024px
- **THEN** 充分利用屏幕空间，布局美观

### Requirement: 浏览页响应式布局
系统应确保浏览页在各种屏幕尺寸下都有良好的布局。

#### Scenario: 移动端浏览页
- **WHEN** 屏幕宽度 < 640px
- **THEN** 欢迎区域高度适当，背景网格列数减少，照片网格单列

#### Scenario: 平板浏览页
- **WHEN** 屏幕宽度 640px - 1024px
- **THEN** 欢迎区域高度适中，背景网格列数适中，照片网格双列

#### Scenario: 桌面浏览页
- **WHEN** 屏幕宽度 > 1024px
- **THEN** 欢迎区域高度固定，背景网格10列，照片网格三列

### Requirement: 背景网格响应式
系统应根据屏幕尺寸调整背景网格的列数和行数。

#### Scenario: 移动端网格
- **WHEN** 屏幕宽度 < 640px
- **THEN** 背景网格使用 4 列 × 3 行

#### Scenario: 平板网格
- **WHEN** 屏幕宽度 640px - 1024px
- **THEN** 背景网格使用 6 列 × 3 行

#### Scenario: 桌面网格
- **WHEN** 屏幕宽度 > 1024px
- **THEN** 背景网格使用 10 列 × 4 行

## Implementation Notes
- 使用 CSS 媒体查询或 Tailwind 响应式类
- 使用 `useMediaQuery` hook 检测屏幕尺寸
- 背景网格需要根据屏幕尺寸动态调整
- 容器高度需要根据屏幕尺寸调整
