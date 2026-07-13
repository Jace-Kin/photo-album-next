# 确保欢迎文字完整展示并统一容器高度 Spec

## Why
当前容器高度 h-[280px] 不够展示完整的欢迎文字，且欢迎文字容器和背景网格容器高度没有完全一致。需要确保欢迎文字完整展示，同时两个容器高度和宽度完全一致，并适当缩小行间距。

## What Changes
- 计算欢迎文字完全展开后的实际高度
- 调整容器高度确保欢迎文字完整展示
- 确保背景网格容器和欢迎文字容器高度宽度完全一致
- 缩小欢迎文字的行间距

## Impact
- Affected code: 
  - `app/gallery/page.tsx` - 容器高度
  - `components/welcome/TypingAnimation.tsx` - 文字容器样式和行间距

## ADDED Requirements

### Requirement: 欢迎文字完整展示
系统应确保欢迎文字完整展示，不被截断。

#### Scenario: 文字展示
- **WHEN** 欢迎文字完全展开后
- **THEN** 所有文字都可见，不被容器截断

### Requirement: 容器高度一致
系统应确保背景网格容器和欢迎文字容器高度宽度完全一致。

#### Scenario: 容器一致
- **WHEN** 页面渲染时
- **THEN** 背景网格容器和欢迎文字容器高度宽度完全一致

### Requirement: 行间距优化
系统应缩小欢迎文字的行间距，使文字更紧凑。

#### Scenario: 行间距
- **WHEN** 欢迎文字显示时
- **THEN** 行间距适当缩小，文字更紧凑

## Implementation Notes
- 欢迎文字有 12 行，缩小行间距后每行约 20px 高度
- 总高度约 12 × 20 = 240px + padding
- 建议容器高度设置为 h-[320px]
- 确保两个容器使用相同的尺寸设置
- 行间距从 leading-snug 改为 leading-tight 或 leading-normal
