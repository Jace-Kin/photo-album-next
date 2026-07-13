# 实现字体自动检测与配置 Spec

## Why
当前新增字体需要手动在 `lib/fonts.ts` 中添加配置，用户希望实现将字体文件放入 `public/fonts/` 目录后自动检测并生成配置，无需手动操作。

## What Changes
- 创建字体自动检测机制
- 扫描 `public/fonts/` 目录获取字体文件列表
- 自动生成字体配置

## Impact
- Affected code: 
  - `lib/fonts.ts`
  - 可能需要新增构建脚本或 API

## ADDED Requirements
### Requirement: 字体自动检测
系统应自动检测 `public/fonts/` 目录中的字体文件并生成配置。

#### Scenario: 新增字体文件
- **WHEN** 用户将字体文件放入 `public/fonts/` 目录
- **THEN** 系统自动检测并生成字体配置

#### Scenario: 构建时生成
- **WHEN** 项目构建或开发服务器启动
- **THEN** 自动扫描字体目录并更新配置

## Implementation Notes
- 方案一：使用 Node.js 脚本在构建时扫描字体目录生成配置文件
- 方案二：使用 Next.js API 在运行时动态加载字体
- 推荐方案一：构建时生成，性能更好
