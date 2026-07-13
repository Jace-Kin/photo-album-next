# 修复 TypeScript 类型错误 Spec

## Why
`setCurrentPhotoIndex` 在 Zustand store 中定义为只接受 `number` 类型参数，但在 `gallery/page.tsx` 和 `useAutoPlay.ts` 中使用了函数形式 `(prev) => newValue`，导致 TypeScript 类型错误。

## What Changes
- 修改 `app/gallery/page.tsx` 中所有使用函数形式的 `setCurrentPhotoIndex` 调用，改为直接传递计算后的数值
- 修改 `lib/hooks/useAutoPlay.ts` 中使用函数形式的 `setCurrentPhotoIndex` 调用，改为直接传递计算后的数值

## Impact
- Affected code: `app/gallery/page.tsx`, `lib/hooks/useAutoPlay.ts`

## ADDED Requirements
### Requirement: 统一使用直接值形式更新
所有 `setCurrentPhotoIndex` 调用应使用直接传递数值的形式，而不是函数形式。

#### Scenario: 下一张照片
- **WHEN** 用户点击下一张照片按钮
- **THEN** 应调用 `setCurrentPhotoIndex((currentPhotoIndex + 1) % filteredPhotos.length)` 而非 `setCurrentPhotoIndex((prev) => (prev + 1) % filteredPhotos.length)`

#### Scenario: 上一张照片
- **WHEN** 用户点击上一张照片按钮
- **THEN** 应调用 `setCurrentPhotoIndex((currentPhotoIndex - 1 + filteredPhotos.length) % filteredPhotos.length)` 而非 `setCurrentPhotoIndex((prev) => (prev - 1 + filteredPhotos.length) % filteredPhotos.length)`
