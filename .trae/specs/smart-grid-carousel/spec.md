# 智能网格轮播方案（允许 colSpan 改变但保持网格填满）Spec

## Why
当前问题：
1. 轮播时允许 colSpan 改变（第157行）
2. 当一个单元格变大时，会占用相邻位置
3. 但没有智能调整其他单元格，导致空白

## What Changes
设计一个智能网格轮播系统：
1. 维护网格占用状态矩阵
2. 选择下一张照片时，智能判断是否可以改变 colSpan
3. 如果改变 colSpan，同时调整相邻单元格确保网格填满

## Impact
- Affected code: 
  - `components/welcome/PhotoCollageBackground.tsx` - 轮播逻辑重构

## ADDED Requirements

### Requirement: 智能网格轮播
系统应确保轮播时网格始终填满，无空白。

#### Scenario: 照片轮播
- **WHEN** 照片轮播时
- **THEN** 网格始终填满，无空白

## Implementation Notes

### 方案：网格占用状态管理

#### 核心数据结构
```typescript
// 网格占用矩阵
// gridOccupancy[row][col] = cellId 或 null
const gridOccupancy: (number | null)[][] = []

// 单元格位置信息
interface CellPosition {
  startRow: number
  startCol: number
  colSpan: number
  rowSpan: number
}
```

#### 智能选择算法
```
1. 计算当前单元格的位置（startRow, startCol）
2. 根据新照片方向确定新的 colSpan
3. 如果 colSpan 需要变大（1→2）：
   a. 检查右侧是否有空间
   b. 如果有，找到右侧的单元格
   c. 同时更新两个单元格：
      - 当前单元格：colSpan=2，新照片
      - 右侧单元格：被合并，显示同一张照片
4. 如果 colSpan 需要变小（2→1）：
   a. 释放右侧空间
   b. 创建新的单元格填补空白
   c. 选择一张新照片填充
```

#### 简化方案（推荐）

**方案：保持 colSpan 不变**
- 轮播时不改变 colSpan
- 只更新照片，不更新布局
- 确保网格布局稳定

**优点：**
- 实现简单
- 网格布局稳定
- 不会出现空白

**缺点：**
- 无法展示不同方向的照片

#### 复杂方案（可选）

**方案：联动更新**
- 当一个单元格变大时，缩小相邻单元格
- 当一个单元格变小时，用新照片填补空白
- 需要复杂的网格管理逻辑

**优点：**
- 可以展示不同方向的照片
- 更丰富的视觉效果

**缺点：**
- 实现复杂
- 可能影响性能

### 推荐方案

**采用简化方案：保持 colSpan 不变**

修改第157行，移除对 colSpan 的更新：
```typescript
// 修改前
const colSpan = newPhoto.orientation === 'landscape' ? Math.min(2, gridConfig.columns) : 1

// 修改后
// 保持原来的 colSpan，不根据新照片方向改变
// const colSpan = cell.colSpan  // 使用原来的值
```

这样可以确保：
1. 网格布局始终稳定
2. 不会出现空白
3. 照片轮播正常工作
