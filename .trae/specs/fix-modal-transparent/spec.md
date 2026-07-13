# 优化悬浮窗模式照片灯箱背景显示 Spec

## Why
当前问题：
1. 照片容器有 `bg-white` 背景色（PhotoModal.tsx 第97行）
2. modal-content 有 `background: white`（globals.css 第210行）

用户希望：
1. 照片容器背景完全透明
2. 灯箱背景保持半透明白色

## What Changes
- 将照片容器的 `bg-white` 改为 `bg-transparent`
- 将 modal-content 的 `background: white` 改为 `background: transparent`

## Impact
- Affected code: 
  - `components/gallery/PhotoModal.tsx` - 照片容器背景
  - `app/globals.css` - modal-content 样式

## ADDED Requirements

### Requirement: 照片容器背景完全透明
系统应确保照片容器背景完全透明。

#### Scenario: 照片显示
- **WHEN** 用户在悬浮窗模式查看照片时
- **THEN** 照片容器背景完全透明

### Requirement: 灯箱背景半透明白色
系统应确保灯箱背景为半透明白色。

#### Scenario: 灯箱显示
- **WHEN** 用户打开灯箱时
- **THEN** 灯箱背景为半透明白色

## Implementation Notes
- 将 `bg-white` 改为 `bg-transparent`
- 将 `background: white` 改为 `background: transparent`
