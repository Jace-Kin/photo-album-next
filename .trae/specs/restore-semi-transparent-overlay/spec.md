# 恢复半透明白色遮罩层 Spec

## Why
之前移除了白色遮罩层，但用户希望恢复它并设置成半透明，确保文字和背景图片都能正常查看。

## What Changes
- 恢复白色遮罩层
- 设置为半透明（如 `bg-white/70` 或 `bg-white/80`）
- 确保文字和背景图片都能正常查看

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 恢复遮罩层

## ADDED Requirements

### Requirement: 半透明遮罩
系统应确保遮罩层为半透明，文字和背景图片都能正常查看。

#### Scenario: 遮罩显示
- **WHEN** 用户访问影集浏览页时
- **THEN** 背景图片和欢迎文字都能正常查看

## Implementation Notes
- 添加 `<div className="absolute inset-0 bg-white/70 pointer-events-none" />`
- 透明度可以根据需要调整（70%、80%等）
