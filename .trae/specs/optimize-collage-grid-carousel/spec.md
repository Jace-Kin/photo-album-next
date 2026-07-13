# 优化照片拼合背景网格和轮播功能 Spec

## Why
当前照片拼合背景网格大小单一（所有单元格相同大小），且只显示固定数量的照片。用户希望网格大小有变化（更有视觉层次感），同时所有照片能够轮播显示。

## What Changes
- 实现不同大小的网格单元（如 1x1、2x2、1x2 等），创造视觉层次
- 实现照片轮播功能，让所有照片都能在不同网格中显示
- 保留实时更新功能，照片文件夹变化时自动更新

## Impact
- Affected code: `components/welcome/PhotoCollageBackground.tsx`

## ADDED Requirements

### Requirement: 多样化网格大小
照片拼合背景 SHALL 使用不同大小的网格单元，创造视觉层次感。

#### Scenario: 网格布局显示
- **WHEN** 用户查看欢迎文字区域
- **THEN** 照片网格包含不同大小的单元格
- **AND** 部分照片占据 2x2 格子，部分占据 1x1 格子
- **AND** 整体布局美观有层次

### Requirement: 照片轮播
所有照片 SHALL 在网格中轮播显示。

#### Scenario: 轮播进行中
- **WHEN** 照片轮播动画进行
- **THEN** 不同照片在不同网格单元中切换显示
- **AND** 轮播动画流畅自然
- **AND** 所有照片都有机会显示

### Requirement: 实时更新保留
照片文件夹变化时，拼合背景 SHALL 自动更新。

#### Scenario: 照片添加
- **WHEN** 用户向 photos 文件夹添加新照片
- **THEN** 新照片加入轮播队列

## Technical Implementation

### 网格布局方案
使用 CSS Grid 的 `grid-span` 属性实现不同大小的单元格：
- 大部分单元格：1x1（基础大小）
- 少量特色单元格：2x2（突出显示）
- 横向单元格：2x1（横向展示）

### 轮播实现
- 使用 `setInterval` 定时切换照片
- 每次切换随机选择几个网格单元更新照片
- 添加淡入淡出动画效果
