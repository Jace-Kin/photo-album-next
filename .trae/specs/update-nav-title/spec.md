# 修改导航标题文字和字体 Spec

## Why
用户希望将影集浏览页导航标题栏左上角的文字修改为"Xixi's Growth Journey"，并使用 Bellamy-Stevenson-2 字体。

## What Changes
- 修改导航标题文字内容为"Xixi's Growth Journey"
- 应用 Bellamy-Stevenson-2 字体到导航标题

## Impact
- Affected code: 
  - 导航组件（Header 或 Navigation 组件）
  - `app/globals.css`（添加字体样式类）

## ADDED Requirements
### Requirement: 导航标题修改
系统应将导航标题修改为指定内容和字体。

#### Scenario: 标题内容
- **WHEN** 用户访问影集浏览页
- **THEN** 导航栏左上角显示"Xixi's Growth Journey"

#### Scenario: 标题字体
- **WHEN** 导航标题显示
- **THEN** 使用 Bellamy-Stevenson-2 字体

## Implementation Notes
- Bellamy-Stevenson-2.otf 字体已在 public/fonts/ 目录
- 字体配置已自动生成在 lib/fonts.ts 中（bellamystevenson）
- 需要找到导航组件并修改标题内容和字体类
