# 修复 Image 警告（LCP 和高度） Spec

## Why
浏览器控制台仍然有两个警告：
1. LCP 图片需要 `loading="eager"` 属性
2. 部分图片高度为 0

## What Changes
- 增加首屏图片的 `loading="eager"` 覆盖范围
- 为轮播图片添加 `priority` 属性
- 确保 CSS Grid 单元格有明确高度

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Image 组件属性

## ADDED Requirements

### Requirement: LCP 图片优化
系统应为首屏可见图片添加 `loading="eager"` 属性。

#### Scenario: LCP 图片
- **WHEN** 图片被检测为 LCP 元素
- **THEN** 图片有 `loading="eager"` 属性，不产生警告

### Requirement: 轮播图片高度
系统应确保轮播图片的父容器有明确高度。

#### Scenario: 轮播图片高度
- **WHEN** 轮播图片加载时
- **THEN** 父容器有明确高度，不产生警告

## Implementation Notes
- 增加 `INITIAL_PRIORITY_COUNT` 覆盖更多首屏图片
- 为轮播图片添加 `priority` 属性
- 检查 CSS Grid 行高分配问题
