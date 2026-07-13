# 调整欢迎文字样式 Spec

## Why
影集浏览页欢迎文字区域与标题栏的间距过大，文字行间距较宽，需要优化以使布局更紧凑。

## What Changes
- 删除欢迎文字容器与标题栏之间的间距（移除 `py-8`）
- 缩小文字行间距（将 `leading-relaxed` 改为 `leading-normal` 或更小）
- 同步调整文本容器内边距

## Impact
- Affected code: `app/gallery/page.tsx`, `components/welcome/TypingAnimation.tsx`

## ADDED Requirements

### Requirement: 欢迎文字布局优化
欢迎文字区域 SHALL 与标题栏紧密衔接，无额外间距。

#### Scenario: 欢迎文字显示
- **WHEN** 用户进入影集浏览页
- **THEN** 欢迎文字区域紧贴标题栏下方
- **AND** 文字行间距紧凑
- **AND** 文本容器高度适当
