# 修复 TypeScript 类型错误 Spec

## Why
存在以下 TypeScript 错误需要修复：
1. `route.ts`: `metadata.exif` 是 `Buffer` 类型，没有 `DateTimeOriginal` 和 `CreateDate` 属性
2. `page.tsx`: `usePhotos` 返回对象中没有 `photosLoaded` 属性

## What Changes
- 修复 EXIF 数据读取方式，使用正确的类型
- 移除或修复 `photosLoaded` 的使用

## Impact
- Affected code: 
  - `app/api/photos/upload/route.ts` - EXIF 读取
  - `app/page.tsx` - usePhotos 使用

## ADDED Requirements

### Requirement: EXIF 数据正确读取
系统应正确读取图片的 EXIF 数据。

#### Scenario: EXIF 读取
- **WHEN** 上传图片时
- **THEN** 正确读取 EXIF 中的日期信息

### Requirement: 类型安全
系统应确保所有代码类型安全，无 TypeScript 错误。

#### Scenario: 类型检查
- **WHEN** 运行类型检查时
- **THEN** 无类型错误
