# 修复 IDE 诊断警告 Spec

## Why
IDE 显示了一些 CSS 诊断警告，虽然不影响实际功能，但为了保持代码整洁，需要处理这些警告。

## What Changes
- 更新 VS Code 设置以减少误报警告
- 配置 CSS 验证规则
- 添加 Tailwind CSS 相关配置

## Impact
- Affected code:
  - `.vscode/settings.json` - VS Code 配置
  - `app/globals.css` - Tailwind CSS 配置（警告来源，但语法正确）
  - `public/listen1/listen1.html` - 第三方音乐播放器（不建议修改）

## ADDED Requirements

### Requirement: 处理 IDE 诊断警告
系统应处理 IDE 显示的 CSS 诊断警告。

#### Scenario: @theme 规则
- **WHEN** IDE 解析 `globals.css` 时
- **THEN** 显示警告（这是 IDE 的误报，`@theme` 是 Tailwind CSS v4 的有效语法）

#### Scenario: AngularJS 模板语法
- **WHEN** IDE 解析 `listen1.html` 时
- **THEN** 显示错误（这是 IDE 的误报，AngularJS 模板语法 `{{}}` 在运行时会被正确解析）

## Resolution

### 已完成的配置更新
1. **`.vscode/settings.json`**:
   - `css.lint.unknownAtRules: "ignore"` - 忽略未知的 at-rules
   - `css.lint.emptyRules: "ignore"` - 忽略空规则集警告
   - `files.associations: { "*.css": "tailwindcss" }` - 将 CSS 文件关联到 Tailwind CSS
   - `tailwindCSS.experimental.configFile: "app/globals.css"` - 指定 Tailwind CSS 配置文件
   - `html.validate.styles: false` - 禁用 HTML 文件中的样式验证
   - `html.validate.scripts: false` - 禁用 HTML 文件中的脚本验证

2. **`.vscode/css_custom_data.json`**:
   - 已定义 `@theme` 等 Tailwind CSS v4 指令

### 无法完全消除的警告
1. **`globals.css` 中的 `@theme` 警告**: 
   - 原因：VS Code 的 CSS 语言服务器不支持 Tailwind CSS v4 的 `@theme` 指令
   - 影响：无，`@theme` 是 Tailwind CSS v4 的有效语法，构建和运行时都能正确处理

2. **`listen1.html` 中的 CSS 解析错误**:
   - 原因：AngularJS 模板语法 `{{}}` 在 `style` 属性中被 CSS 解析器误解析
   - 影响：无，这是第三方文件，运行时 AngularJS 会正确处理模板语法
