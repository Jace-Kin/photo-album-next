# 优化照片灯箱样式 Spec

## Why
用户希望：
1. 灯箱背景改为半透明，能看到影集浏览页的内容
2. 去除容器的阴影

## What Changes
- 将 `modal-overlay` 背景从 `rgba(255, 255, 255, 0.95)` 改为更透明的值
- 将 `modal-content` 的 `box-shadow` 移除

## Impact
- Affected code: 
  - `app/globals.css` - modal-overlay 和 modal-content 样式

## ADDED Requirements

### Requirement: 半透明背景
系统应确保灯箱背景半透明，能看到影集浏览页的内容。

#### Scenario: 灯箱显示
- **WHEN** 用户打开灯箱时
- **THEN** 背景半透明，能看到影集浏览页的内容

### Requirement: 无阴影
系统应确保灯箱容器无阴影。

#### Scenario: 容器显示
- **WHEN** 用户查看灯箱时
- **THEN** 容器无阴影

## Implementation Notes
- 将 `background: rgba(255, 255, 255, 0.95)` 改为 `rgba(255, 255, 255, 0.7)`
- 移除 `box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15)`
