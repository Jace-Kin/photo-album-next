# 为影集添加 AI 描述生成和智能标签推荐功能 Spec

## Why
用户在上传照片或编辑照片时，需要手动输入描述和标签，这既耗时又可能不够准确。通过 AI 功能自动生成照片描述和智能标签推荐，可以大大提升用户体验，同时保留手动修改的灵活性。

## What Changes
- 将 Ollama 本地 AI 服务集成到项目结构中
- 实现自动检测、下载和安装 Ollama 的功能
- 创建本地 AI 服务 API 端点
- 在上传页面添加 AI 生成按钮
- 在编辑面板中添加 AI 开关按钮
- **开箱即用：无需用户手动安装任何 AI 服务**

## Impact
- Affected code:
  - `app/api/ai/` - 新建本地 AI API 路由
  - `lib/ai/` - 本地 AI 服务工具函数（含自动安装）
  - `scripts/setup-ai.ts` - AI 服务自动安装脚本
  - `components/editor/UploadEditPanel.tsx` - 上传时 AI 推荐
  - `components/editor/EditPanel.tsx` - 编辑时 AI 推荐
  - `types/index.ts` - 添加相关类型定义
  - `package.json` - 添加 AI 服务启动脚本

## ADDED Requirements

### Requirement: AI 安全性保障
系统应确保所有 AI 处理在本地完成，图片信息不会上传到外部服务器。

#### Scenario: 本地处理
- **WHEN** 用户使用 AI 功能时
- **THEN** 所有图片处理和 AI 分析都在本地完成，不会上传到任何外部服务器

#### Scenario: 数据隐私
- **WHEN** AI 分析照片内容时
- **THEN** 图片数据仅在本地计算机上处理，确保用户隐私安全

### Requirement: 开箱即用
系统应自动处理 AI 服务的安装和配置，用户无需任何手动操作。

#### Scenario: 自动安装
- **WHEN** 用户首次使用 AI 功能且本地未安装 Ollama
- **THEN** 系统自动下载并安装 Ollama，自动拉取所需模型

#### Scenario: 自动启动
- **WHEN** 项目启动时
- **THEN** 自动检测并启动本地 AI 服务

#### Scenario: 无缝使用
- **WHEN** 用户点击 AI 生成按钮
- **THEN** 系统自动处理所有后台工作，用户无需关心技术细节

### Requirement: AI 描述生成
系统应支持通过本地 AI 自动生成照片描述。

#### Scenario: 上传时生成描述
- **WHEN** 用户上传照片并点击 AI 生成按钮
- **THEN** 系统调用本地 AI 服务生成描述推荐，用户可选择采用或手动修改

#### Scenario: 编辑时生成描述
- **WHEN** 用户在编辑模式下点击照片编辑按钮并启用 AI 开关
- **THEN** 系统调用本地 AI 服务生成描述推荐

### Requirement: 智能标签推荐
系统应支持通过本地 AI 自动推荐照片标签。

#### Scenario: 标签推荐
- **WHEN** 用户请求 AI 生成标签
- **THEN** 系统返回相关标签列表供用户选择

## Implementation Notes

### AI 服务集成方案
**Ollama 本地模型** - 完全免费，本地运行，安全可靠
- 支持视觉语言模型：LLaVA（轻量级）、BakLLaVA 等
- 自动检测 Ollama 是否安装
- 自动下载安装 Ollama（Windows/Mac/Linux）
- 自动拉取所需模型
- 自动启动 Ollama 服务

### 项目结构集成
```
photo-album-next/
├── lib/
│   └── ai/
│       ├── ollama.ts          # Ollama 服务工具函数
│       ├── installer.ts       # 自动安装器
│       └── models.ts          # 模型管理
├── scripts/
│   └── setup-ai.ts            # AI 服务安装脚本
├── app/
│   └── api/
│       └── ai/
│           ├── status/route.ts  # 服务状态
│           ├── describe/route.ts # 描述生成
│           └── tags/route.ts     # 标签推荐
└── package.json               # 添加 AI 相关脚本
```

### 自动安装流程
1. 项目启动时检测 Ollama 是否安装
2. 如果未安装，自动下载对应平台的 Ollama 安装包
3. 静默安装 Ollama
4. 自动拉取 LLaVA 模型
5. 启动 Ollama 服务
6. AI 功能就绪

### 安全性保障
- 图片通过本地 base64 发送给本地 Ollama 服务
- 不使用任何云端 API
- 不发送任何数据到外部服务器
- 完全离线可用（模型下载后）
