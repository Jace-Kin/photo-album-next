# 修复 LCP 图片加载警告 Spec

## Why
Next.js 检测到首屏可见的 LCP（Largest Contentful Paint）图片使用了 `loading="lazy"`，这会延迟首屏图片的加载，影响性能。根据 Next.js 文档，首屏可见的图片应该使用 `loading="eager"` 或 `priority` 属性。

## What Changes
- 为首屏可见的图片添加 `loading="eager"` 或 `priority` 属性
- 确保瀑布流布局中首屏图片优先加载

## Impact
- Affected code:
  - `components/gallery/PhotoGrid.tsx` - 瀑布流图片组件
  - `app/gallery/page.tsx` - Gallery 页面

## ADDED Requirements

### Requirement: LCP 图片优先加载
系统 SHALL 为首屏可见的 LCP 图片设置优先加载。

#### Scenario: 首屏图片加载
- **WHEN** 图片位于首屏可见区域
- **THEN** 使用 `loading="eager"` 或 `priority` 属性
- **AND** 不使用 `loading="lazy"`

#### Scenario: 非首屏图片加载
- **WHEN** 图片不在首屏可见区域
- **THEN** 使用 `loading="lazy"` 延迟加载

## Implementation Notes

根据 Next.js 文档：
- `loading="eager"`: 图片立即加载，不延迟
- `loading="lazy"`: 图片延迟加载，直到滚动到视口
- `priority`: 等同于 `loading="eager"` + `preload`

对于瀑布流布局：
- 首屏可见的前几张图片（每列第一张）应使用 `loading="eager"`
- 其余图片使用 `loading="lazy"`
