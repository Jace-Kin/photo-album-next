# 修改影集浏览页底色为白色 Spec

## Why
用户希望影集浏览页的底色改为白色，当前底色是 `#F0EFEB`（米色/灰白色）。

## What Changes
- 修改 `globals.css` 中的 `--color-background` 变量为白色

## Impact
- Affected code: 
  - `app/globals.css` - 主题变量

## ADDED Requirements

### Requirement: 白色底色
系统应将影集浏览页的底色改为白色。

#### Scenario: 页面底色
- **WHEN** 用户访问影集浏览页时
- **THEN** 页面底色为白色

## Implementation Notes
- 修改 `--color-background: #F0EFEB;` 为 `--color-background: #FFFFFF;`
