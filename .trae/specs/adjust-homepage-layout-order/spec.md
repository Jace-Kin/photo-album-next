# 调整首页布局顺序 Spec

## Why
用户希望调整首页元素顺序，将描述文字移到按钮下方，同时确保主副标题始终在画面高度方向居中显示。

## What Changes
- 将描述文字从标题下方移到按钮下方
- 调整主副标题位置，确保在画面高度方向居中
- 保持响应式布局

## Impact
- Affected code:
  - `app/page.tsx` - 首页布局调整

## ADDED Requirements

### Requirement: 描述文字位置
系统应将描述文字放置在"开启时光之旅"按钮下方。

#### Scenario: 布局顺序
- **WHEN** 用户查看首页时
- **THEN** 描述文字位于按钮下方

### Requirement: 主副标题居中
系统应确保主副标题组合始终在画面高度方向居中。

#### Scenario: 垂直居中
- **WHEN** 用户查看首页时
- **THEN** 主标题和副标题组合位于画面垂直方向的中心位置

### Requirement: 响应式布局
系统应确保在不同分辨率下布局正确。

#### Scenario: 响应式适配
- **WHEN** 屏幕尺寸变化时
- **THEN** 布局自动调整，主副标题保持居中

## Implementation Notes
- 使用 flexbox 布局
- 主副标题区域使用 `justify-center` 居中
- 描述文字移到按钮容器下方
