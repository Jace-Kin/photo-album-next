# 修复欢迎文字背景网格照片不显示问题 Spec

## Why
在优化背景色时，添加了一个白色遮罩层 `bg-white` 覆盖在网格上方，导致照片被完全遮挡无法显示。

## What Changes
- 移除遮挡照片的白色遮罩层

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 移除遮罩层

## ADDED Requirements

### Requirement: 照片正常显示
系统应确保欢迎文字背景网格中的照片正常显示。

#### Scenario: 照片显示
- **WHEN** 用户访问影集浏览页时
- **THEN** 欢迎文字背景网格中的照片正常显示

## Implementation Notes
- 移除 `<div className="absolute inset-0 bg-white pointer-events-none" />` 这行代码
