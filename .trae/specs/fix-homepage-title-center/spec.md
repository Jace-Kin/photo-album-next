# 优化 AI 功能集成和用户体验 Spec

## Why

当前 AI 功能存在以下问题：

1. 当 Ollama 未安装时，AI 按钮完全不显示，用户无法知道有 AI 功能
2. 用户需要手动安装 Ollama，不是真正的开箱即用
3. 缺少 AI 服务状态提示和安装引导

## What Changes

* 始终显示 AI 按钮，当 Ollama 未安装时显示安装引导

* 添加一键安装 Ollama 的功能

* 添加 AI 服务状态提示

* 优化用户体验，让 AI 功能真正开箱即用

## Impact

* Affected code:

  * `components/editor/EditPanel.tsx` - 始终显示 AI 按钮，添加状态提示

  * `components/editor/UploadEditPanel.tsx` - 始终显示 AI 按钮，添加状态提示

  * `lib/ai/ollama.ts` - 添加自动安装功能

  * `app/api/ai/install/route.ts` - 新增安装 API

  * `app/api/ai/status/route.ts` - 增强状态检测

## ADDED Requirements

### Requirement: 始终显示 AI 按钮

系统应始终显示 AI 按钮，无论 Ollama 是否安装。

#### Scenario: 显示 AI 按钮

* **WHEN** 用户打开编辑面板时

* **THEN** AI 按钮始终可见，显示当前状态（可用/安装中/未安装）

### Requirement: AI 状态提示

系统应在 AI 按钮旁显示当前状态。

#### Scenario: 状态提示

* **WHEN** Ollama 未安装时

* **THEN** 显示"点击安装"提示

* **WHEN** Ollama 已安装但未运行时

* **THEN** 显示"启动中"提示

* **WHEN** Ollama 可用时

* **THEN** 显示"AI 生成"按钮

### Requirement: 一键安装

系统应支持一键安装 Ollama。

#### Scenario: 自动安装

* **WHEN** 用户点击"安装 AI 服务"按钮

* **THEN** 系统自动下载并安装 Ollama

## Implementation Notes

* 使用 Ollama 官方安装脚本

* Windows: 下载并运行安装程序

* Mac/Linux: 使用官方安装脚本

* 安装完成后自动拉取模型

