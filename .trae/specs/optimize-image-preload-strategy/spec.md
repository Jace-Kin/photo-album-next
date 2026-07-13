# 优化图片预加载策略 Spec

## Why
当前图片预加载策略存在以下问题：
1. 预加载逻辑分散在多个组件和 hooks 中，难以维护
2. 预加载优先级不够明确，可能导致关键图片加载延迟
3. 没有考虑网络状况和设备性能差异
4. 缺乏预加载状态监控和错误处理
5. 需要遵循性能验收规范

## What Changes
- 统一预加载策略管理
- 优化预加载优先级（LCP 优先）
- 添加网络状况检测
- 添加预加载状态监控
- 添加错误处理和重试机制
- 集成性能验收步骤

## Impact
- Affected specs: enhance-gallery-image-preload, optimize-preload-timing
- Affected code:
  - `lib/hooks/useImagePreload.ts` - 优化预加载逻辑
  - `lib/utils/preloadManager.ts` - 新建统一预加载管理器
  - `app/page.tsx` - 使用新的预加载策略
  - `app/gallery/page.tsx` - 使用新的预加载策略

## ADDED Requirements

### Requirement: 统一预加载管理器
系统 SHALL 提供统一的预加载管理器。

#### Scenario: 预加载管理器初始化
- **WHEN** 应用启动时
- **THEN** 创建预加载管理器实例
- **AND** 根据网络状况调整预加载策略

#### Scenario: 预加载队列管理
- **WHEN** 添加预加载任务
- **THEN** 根据优先级排序
- **AND** 按并发限制执行

### Requirement: 智能预加载策略
系统 SHALL 根据网络状况和设备性能调整预加载策略。

#### Scenario: 慢速网络
- **WHEN** 检测到慢速网络（3G）
- **THEN** 减少预加载数量
- **AND** 降低图片质量

#### Scenario: 快速网络
- **WHEN** 检测到快速网络（WiFi/4G）
- **THEN** 增加预加载数量
- **AND** 预加载高质量图片

### Requirement: LCP 优先预加载
系统 SHALL 优先预加载 LCP（Largest Contentful Paint）候选图片。

#### Scenario: 首页 LCP 图片
- **WHEN** 首页加载时
- **THEN** 优先预加载 Banner 图片
- **AND** 优先预加载标题区域背景图片

#### Scenario: Gallery 页面 LCP 图片
- **WHEN** 进入 Gallery 页面时
- **THEN** 优先预加载首屏可见照片
- **AND** 优先预加载背景网格照片

### Requirement: 预加载状态监控
系统 SHALL 提供预加载状态监控。

#### Scenario: 预加载进度
- **WHEN** 预加载进行中
- **THEN** 跟踪已加载/总数
- **AND** 提供加载进度回调

#### Scenario: 预加载错误处理
- **WHEN** 预加载失败
- **THEN** 记录错误日志
- **AND** 可选重试机制

### Requirement: 性能验收
每次优化后必须进行性能验收。

#### Scenario: 验收测试
- **WHEN** 完成预加载优化
- **THEN** 运行 Lighthouse 测试
- **AND** 验证 FCP < 1.5s, LCP < 2.5s, CLS < 0.1

## Implementation Notes

### 预加载优先级
1. **P0 - 关键路径**: Banner 图片、首屏可见照片
2. **P1 - 高概率访问**: 背景网格照片、相邻照片
3. **P2 - 可能访问**: 其他照片

### 网络检测
```typescript
interface NetworkInfo {
  effectiveType: '4g' | '3g' | '2g' | 'slow-2g' | 'unknown'
  downlink: number
  rtt: number
}
```

### 预加载配置
```typescript
interface PreloadConfig {
  maxConcurrent: number
  timeout: number
  retryCount: number
  priority: 'high' | 'medium' | 'low'
}
```
