# 修复网格显示和 LCP 警告 Spec

## Why
1. 当前网格显示为 4 行半，观感不好
2. LCP 图片缺少 `loading="eager"` 属性

## What Changes
- 调整网格行高计算，确保正好显示 4 行
- 为 LCP 图片添加 `loading="eager"` 属性

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - Grid 行高和图片加载
  - `lib/utils/gridPhotos.ts` - 网格生成逻辑

## ADDED Requirements

### Requirement: 网格正好 4 行
系统应确保网格正好显示 4 行，不多不少。

#### Scenario: 网格行数
- **WHEN** 网格渲染时
- **THEN** 正好显示 4 行，没有半行

### Requirement: LCP 图片优化
系统应为 LCP 图片添加 `loading="eager"` 属性。

#### Scenario: LCP 图片
- **WHEN** 图片被检测为 LCP 元素
- **THEN** 图片有 `loading="eager"` 属性，不产生警告

## Implementation Notes
- 容器高度 320px，padding 8px*2=16px，剩余 304px
- 4 行，每行高度 = 304 / 4 = 76px
- gap 8px，每行实际高度 = (304 - 24) / 4 = 70px
- 调整 minHeight 计算或移除 minHeight
- 确保 INITIAL_PRIORITY_COUNT 覆盖所有首屏图片
