# 优化筛选面板日期范围筛选 Spec

## Why
现有筛选面板中的日期范围筛选功能较为基础，缺少快捷选择和良好的交互体验。需要优化日期筛选的 UI 和交互，提升用户使用便捷性。

## What Changes
- 添加日期快捷选择按钮（今天、最近7天、最近30天、本月、上月等）
- 改进日期选择器的布局和样式
- 添加日期范围的视觉反馈和清除按钮
- 优化移动端日期选择体验

## Impact
- Affected specs: 照片筛选功能
- Affected code: `components/filter/FilterPanel.tsx`

## ADDED Requirements

### Requirement: 日期快捷选择
系统 SHALL 提供日期快捷选择按钮，方便用户快速选择常用日期范围。

#### Scenario: 快捷日期选择
- **WHEN** 用户点击筛选面板中的日期快捷按钮
- **THEN** 自动填充对应的开始和结束日期
- **AND** 支持的快捷选项包括：今天、最近7天、最近30天、本月、上月、今年

### Requirement: 日期选择器优化
日期选择器 SHALL 提供更好的视觉反馈和交互体验。

#### Scenario: 日期选择交互
- **WHEN** 用户选择日期范围
- **THEN** 显示已选择的日期范围摘要
- **AND** 提供一键清除日期的按钮
- **AND** 日期输入框样式统一美观

## Technical Implementation

### 快捷日期选项设计

```typescript
interface DatePreset {
  label: string
  getValue: () => { start: string; end: string }
}

const datePresets: DatePreset[] = [
  { label: '今天', getValue: () => { const today = new Date(); return { start: formatDate(today), end: formatDate(today) } } },
  { label: '最近7天', getValue: () => { ... } },
  { label: '最近30天', getValue: () => { ... } },
  { label: '本月', getValue: () => { ... } },
  { label: '上月', getValue: () => { ... } },
  { label: '今年', getValue: () => { ... } },
]
```

### UI 布局优化

```
按日期筛选
┌─────────────────────────────────────────┐
│ [今天] [最近7天] [最近30天] [本月] [上月] │  <- 快捷按钮
├─────────────────────────────────────────┤
│ 开始日期          结束日期        [清除] │  <- 日期选择器
│ [日期选择器]      [日期选择器]           │
├─────────────────────────────────────────┤
│ 已选择: 2024-01-01 至 2024-01-31        │  <- 日期范围摘要（可选）
└─────────────────────────────────────────┘
```
