# 修复 Listen1 网页环境兼容性 Spec

## Why
Listen1 是一个 Chrome 扩展，在普通网页环境中运行时依赖 Chrome 扩展 API（如 `chrome.runtime.getBackgroundPage`、`chrome.cookies` 等），这些 API 在普通浏览器环境中不存在，导致控制台报错。

## What Changes
- 修改 `bridge.js` 添加对非 Chrome 扩展环境的支持
- 修改 `lowebutil.js` 添加对非扩展环境的 cookie API 模拟
- 修改 `player_thread.js` 确保在 'front' 模式下正常工作
- 修改 `controller/play.js` 确保在普通网页环境中使用 'front' 模式

## Impact
- Affected code:
  - `public/listen1/js/bridge.js` - 添加环境检测和兼容处理
  - `public/listen1/js/lowebutil.js` - 添加 cookie API 模拟
  - `public/listen1/js/player_thread.js` - 确保 front 模式正常工作
  - `public/listen1/js/controller/play.js` - 确保使用正确的播放模式

## ADDED Requirements

### Requirement: 网页环境兼容性
系统应确保 Listen1 音乐播放器在普通网页环境中正常运行，不依赖 Chrome 扩展 API。

#### Scenario: 非扩展环境运行
- **WHEN** Listen1 在普通网页 iframe 中加载时
- **THEN** 播放器应使用 'front' 模式运行，不调用 Chrome 扩展 API

### Requirement: 播放器功能正常
- **WHEN** 用户在网页环境中使用播放器时
- **THEN** 播放器应能正常播放音乐、显示界面

## Implementation Notes

### 问题分析
1. `bridge.js` 中的 `getBackgroundPlayerAsync` 调用 `chrome.runtime.getBackgroundPage`，在非扩展环境中 `chrome` 对象不存在
2. `lowebutil.js` 中的 `cookieGet`、`cookieSet`、`cookieRemove` 依赖 `chrome.cookies` API
3. `controller/play.js` 默认使用 'background' 模式，需要改为 'front' 模式

### 解决方案
1. 在 `bridge.js` 开头添加环境检测，检测是否在 Chrome 扩展环境中
2. 在非扩展环境中，提供模拟的 chrome API 或直接使用 'front' 模式
3. 修改 `lowebutil.js` 中的 cookie 函数，在非扩展环境中使用 document.cookie
4. 确保 `player_thread.js` 中的 `mode` 默认为 'front'
