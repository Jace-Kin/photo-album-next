# 修复 CSS @theme 警告 Spec

## Why
VS Code 的 CSS 验证器不认识 Tailwind CSS v4 的 `@theme` 语法，这是一个已知的兼容性问题。`@theme` 是 Tailwind CSS v4 的新特性，用于定义主题变量。

## What Changes
- 在 VS Code 设置中添加 CSS 自定义规则，忽略 `@theme` 警告

## Impact
- Affected code: 
  - `.vscode/settings.json` - VS Code 配置

## ADDED Requirements

### Requirement: 无 CSS 警告
系统应确保 VS Code 不显示 `@theme` 警告。

#### Scenario: CSS 验证
- **WHEN** 打开 globals.css 时
- **THEN** 无 `@theme` 警告

## Implementation Notes
- 在 `.vscode/settings.json` 中添加 `css.lint.validProperties` 配置
- 或者使用 `css.customData` 指定自定义 CSS 规则
