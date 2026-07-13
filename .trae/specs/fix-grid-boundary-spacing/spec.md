# 修复欢迎文字背景网格边界问题 Spec

## Why
问题根源：
1. Grid 容器有 `p-1 sm:p-2` padding，导致背景网格距离容器边界有间距
2. TypingAnimation 组件有 `p-3` padding，导致欢迎文字容器和背景网格容器大小不一致
3. 上下边界间距不一致

## What Changes
- 移除 Grid 容器的 padding，让背景网格填满整个容器
- 移除 TypingAnimation 的 padding，让欢迎文字容器和背景网格容器大小一致
- 确保 Grid 仍然能自动分配行高，无警告，无半行

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 容器样式
  - `components/welcome/TypingAnimation.tsx` - 文字容器样式

## ADDED Requirements

### Requirement: 背景网格填满容器
系统应确保背景网格距离容器所有边界为 0。

#### Scenario: 背景网格边界
- **WHEN** 背景网格渲染时
- **THEN** 距离容器所有边界为 0

### Requirement: 欢迎文字容器和背景网格容器大小一致
系统应确保欢迎文字容器和背景网格容器大小完全一致。

#### Scenario: 容器大小一致
- **WHEN** 页面渲染时
- **THEN** 欢迎文字容器和背景网格容器大小完全一致

## Implementation Notes
- 移除 Grid 容器的 `p-1 sm:p-2`
- 移除 TypingAnimation 的 `p-3`
- 重新计算 minHeight（不需要考虑 padding）
