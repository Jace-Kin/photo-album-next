# 修复 Maximum update depth exceeded 错误 Spec

## Why
`useGridConfig` hook 每次渲染都返回新的对象，导致依赖数组中的 `gridConfig` 每次都变化，触发无限循环。

## What Changes
- 使用 `useMemo` 缓存 `useGridConfig` 返回的对象
- 确保只有断点变化时才返回新对象

## Impact
- Affected code: 
  - `lib/hooks/useResponsive.ts` - useGridConfig hook

## ADDED Requirements

### Requirement: 稳定的 gridConfig 对象
系统应确保 `useGridConfig` 返回的对象在断点不变时保持稳定。

#### Scenario: gridConfig 稳定性
- **WHEN** 断点不变时
- **THEN** `useGridConfig` 返回相同的对象引用

## Implementation Notes
- 使用 `useMemo` 缓存返回的对象
- 只在 `breakpoint` 变化时才创建新对象
