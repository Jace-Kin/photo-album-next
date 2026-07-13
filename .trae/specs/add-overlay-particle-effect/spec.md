# 首页遮罩层粒子/光晕动效 Spec

## Why
当前首页的半透明黑色遮罩层是静态的，增加微妙的粒子动效或光晕效果可以提升视觉层次感和高级感，同时保持大气简约的整体风格。

## What Changes
- 在遮罩层上添加微妙的粒子漂浮动效或柔和光晕效果
- 创建独立的动效组件，便于维护和调整

## Impact
- Affected specs: 欢迎页面视觉效果
- Affected code: 
  - `components/welcome/ParticleOverlay.tsx` (新建)
  - `app/page.tsx`

## ADDED Requirements

### Requirement: 遮罩层微妙动效
系统 SHALL 在遮罩层上展示微妙的粒子或光晕动效。

#### Scenario: 粒子动效展示
- **WHEN** 用户访问首页
- **THEN** 遮罩层上显示缓慢漂浮的粒子效果
- **AND** 粒子运动平滑，无弹跳、闪烁等夸张效果

#### Scenario: 动效性能
- **WHEN** 动效运行时
- **THEN** 不影响页面整体性能
- **AND** 使用 CSS 动画或 requestAnimationFrame 优化

### Requirement: 大气简约风格
动效 SHALL 保持大气简约的整体风格。

#### Scenario: 视觉风格控制
- **WHEN** 动效展示时
- **THEN** 粒子/光晕大小适中，数量适度
- **AND** 颜色与整体设计协调（白色/浅色半透明）
- **AND** 运动速度缓慢优雅

## Technical Implementation

### 方案选择：CSS 粒子动画（推荐）

使用纯 CSS 实现粒子漂浮效果，性能好且易于控制：

```typescript
// ParticleOverlay.tsx
// 生成随机位置的粒子，使用 CSS animation 实现缓慢漂浮
```

**粒子参数设计：**
- 数量：15-25 个粒子
- 大小：2px - 6px
- 颜色：rgba(255, 255, 255, 0.1) - rgba(255, 255, 255, 0.3)
- 动画时长：20s - 40s（缓慢）
- 动画类型：translate + opacity 渐变

**CSS 动画特点：**
- 使用 `transform` 和 `opacity`（GPU 加速）
- 无弹跳效果（ease-in-out 缓动）
- 无闪烁（平滑透明度变化）

### 备选方案：Canvas 光晕效果

如果需要更复杂的光晕效果，可使用 Canvas 实现：
- 多个柔和的光晕点缓慢移动
- 高斯模糊效果
- 性能略低于 CSS 方案
