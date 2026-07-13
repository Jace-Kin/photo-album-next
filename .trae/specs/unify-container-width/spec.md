# 统一导航栏和网格容器宽度配置 Spec

## Why
用户希望将容器宽度设置为全屏宽，同时确保导航栏和欢迎文字背景网格的容器宽度保持同步，方便后续统一调整。

## What Changes
- 创建统一的容器配置常量
- 将导航栏和欢迎文字背景网格的容器宽度设置为全屏宽
- 确保后续修改容器宽度时两者同步调整

## Impact
- Affected code: 
  - `components/header/GalleryHeader.tsx`
  - `app/gallery/page.tsx`
  - 可能需要创建共享配置文件

## ADDED Requirements
### Requirement: 统一容器配置
系统应使用统一的容器配置，确保导航栏和网格容器宽度同步。

#### Scenario: 全屏宽度
- **WHEN** 页面渲染时
- **THEN** 导航栏和网格容器使用全屏宽度

#### Scenario: 同步调整
- **WHEN** 修改容器宽度配置
- **THEN** 导航栏和网格容器宽度同步调整

## Implementation Notes
- 创建共享的容器配置常量
- 移除 max-w-7xl 限制，使用 w-full
- 保持 px-4 的内边距确保内容不贴边
