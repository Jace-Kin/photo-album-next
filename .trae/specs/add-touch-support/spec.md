# 为影集添加触摸滑动设备支持 Spec

## Why
当前影集主要依赖键盘和鼠标交互，在触摸设备上体验不佳。需要为所有交互添加触摸滑动支持，确保触摸设备用户能正常体验所有功能。

## What Changes
- PhotoModal 添加触摸滑动支持（左右滑动切换照片，向下滑动关闭）
- BannerSlider 添加触摸滑动支持（左右滑动切换横幅）
- 确保所有按钮和交互元素有足够的触摸区域

## Impact
- Affected code:
  - `components/gallery/PhotoModal.tsx` - 照片模态框触摸支持
  - `components/welcome/BannerSlider.tsx` - 横幅轮播触摸支持

## ADDED Requirements

### Requirement: PhotoModal 触摸支持
系统应为照片模态框添加触摸滑动支持。

#### Scenario: 左右滑动切换照片
- **WHEN** 用户在照片上左右滑动时
- **THEN** 切换到上一张或下一张照片

#### Scenario: 向下滑动关闭
- **WHEN** 用户在照片上向下滑动时
- **THEN** 关闭照片模态框

### Requirement: BannerSlider 触摸支持
系统应为横幅轮播添加触摸滑动支持。

#### Scenario: 左右滑动切换横幅
- **WHEN** 用户在横幅上左右滑动时
- **THEN** 切换到上一张或下一张横幅

### Requirement: 触摸区域大小
系统应确保所有交互元素有足够的触摸区域。

#### Scenario: 按钮触摸区域
- **WHEN** 用户触摸按钮时
- **THEN** 按钮响应触摸，触摸区域至少 44x44 像素
