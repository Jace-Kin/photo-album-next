# 固定欢迎文字容器高度 Spec

## Why
当前欢迎文字容器高度会随打字动画逐字显示而变化，导致背景照片拼合区域高度不稳定。需要固定容器高度为完全展开状态下的最大高度，确保布局稳定性。

## What Changes
- 修改 TypingAnimation 组件，使用隐藏占位元素预渲染完整文本
- 容器高度始终为完全展开时的最大高度
- 打字动画文本覆盖在占位元素上方显示
- 确保不同屏幕尺寸下高度一致性

## Impact
- Affected code: `components/welcome/TypingAnimation.tsx`

## ADDED Requirements

### Requirement: 固定容器高度
欢迎文字容器高度 SHALL 始终保持完全展开状态下的最大高度，不随打字动画进度变化。

#### Scenario: 打字动画进行中
- **WHEN** 打字动画正在逐字显示文本
- **THEN** 容器高度保持为完全展开时的最大高度
- **AND** 背景照片区域高度稳定不变

#### Scenario: 不同屏幕尺寸
- **WHEN** 用户在不同屏幕尺寸下查看
- **THEN** 容器高度根据屏幕尺寸自适应
- **AND** 高度始终为该尺寸下完全展开的最大高度

### Requirement: 文字正确显示
文字内容 SHALL 在固定高度容器内正确显示，无溢出或截断。

#### Scenario: 文字显示
- **WHEN** 文字内容渲染
- **THEN** 所有文字在容器内正确显示
- **AND** 无溢出或截断问题
- **AND** 打字动画流畅自然

## Technical Implementation

### 实现方案
使用双层结构：
1. 底层：隐藏的占位元素，包含完整文本，撑开容器高度
2. 顶层：可见的打字动画文本，覆盖在占位元素上方

```jsx
<div className="relative">
  {/* 占位元素 - 隐藏但撑开高度 */}
  <div className="invisible">
    {fullText}
  </div>
  {/* 打字动画 - 绝对定位覆盖 */}
  <div className="absolute inset-0">
    {displayedText}
    <Cursor />
  </div>
</div>
```
