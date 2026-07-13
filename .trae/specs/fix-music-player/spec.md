# 修复音乐播放器加载问题 Spec

## Why
音乐播放器组件 `MusicPlayer.tsx` 尝试加载 `/listen1/listen1.html`，但 `public/listen1` 目录不存在。

## What Changes
- 添加 listen1 音乐播放器到 `public/listen1` 目录
- 从 listen1 官方仓库下载音乐播放器文件

## Impact
- Affected code: 
  - `public/listen1/` - 需要添加 listen1 音乐播放器文件

## ADDED Requirements

### Requirement: 音乐播放器正常加载
系统应确保音乐播放器点击后能正确加载。

#### Scenario: 音乐播放
- **WHEN** 用户点击音乐播放器按钮时
- **THEN** 音乐播放器正常显示并可用

## Implementation Notes

### 操作优先级
1. **优先**：添加 listen1 音乐播放器到 `public/listen1` 目录
2. **其次**：从 listen1 官方仓库下载音乐播放器文件
3. **不考虑**：使用其他音乐服务替代

### listen1 官方仓库
- GitHub: https://github.com/listen1/listen1_chrome_extension
- 需要下载构建后的文件，包含 `listen1.html` 入口文件
