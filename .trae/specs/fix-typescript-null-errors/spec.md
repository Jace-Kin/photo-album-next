# 修复 TypeScript 和 CSS 诊断问题 Spec

## Why
存在 TypeScript 类型错误和 CSS 警告，需要修复以确保代码质量和类型安全。

## What Changes
- 修复 `app/api/collage/route.ts` 中 `photoCache` 可能为 null 的类型错误
- CSS `@theme` 警告是 Tailwind CSS v4 的新特性，VS Code CSS 验证工具暂不支持，不影响功能

## Impact
- Affected code: `app/api/collage/route.ts`

## ADDED Requirements
### Requirement: 类型安全
系统应确保所有变量在使用前进行空值检查。

#### Scenario: photoCache 空值处理
- **WHEN** 访问 `photoCache.photos` 时
- **THEN** 应确保 `photoCache` 不为 null

## Implementation Notes
- 在访问 `photoCache` 属性前添加非空断言或条件检查
- 由于 `needsRescan` 检查后 `photoCache` 一定已被赋值，可使用非空断言 `!`
