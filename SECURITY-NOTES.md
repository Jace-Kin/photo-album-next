# 安全审计注记 (Dev 工具链)

> 最近更新: 2026-07-31 · 维护者: Codex Agent

## 概要

- 生产依赖 (`npm audit --omit=dev`): **0 高危**，运行时安全已锁定。
- 全量审计含 **23 个 high**，均位于**仅开发期(dev)工具链**的传递依赖，**不进生产运行时、不处理不可信输入**。

## 两组来源与为何无法非破坏性清零

### A. eslint 工具链 (~8)

`eslint-config-next@16.2.12` 捆绑的插件其后置依赖携带旧版 minimatch/brace-expansion；同时 `eslint@9.39.5` 本身在受影响范围。

- eslint 10 本身已不在 advisory 范围(修复线止于 10.0.0-rc.2)，升回去可清掉 eslint 侧。
- 但 `eslint-plugin-react@7.37.5`(当前 latest，eslint-config-next 已捆绑) 的 peer 仍为 `eslint ^3..^9.7`，**不支持 eslint 10**；升 eslint 10 会导致 lint 崩溃(`context.getFilename is not a function`)。
- `eslint-plugin-import@2.32.0` / `eslint-plugin-jsx-a11y@6.10.2` 的 peer 同样未含 eslint 10。
- 即:当前 eslint 生态尚未发布 eslint-10 兼容插件，无干净解。暂留 eslint 9 以保 lint 可用。

### B. electron-builder 打包工具链 (~13)

`electron-builder@26.15.7` 自身及其传递依赖 (asar/universal/winstaller/ejs/jake/glob/rimraf/temp/dir-compare/filelist) 命中高危。

- 仅在打包安装包(electron-builder)时运行; `npm run build`(next build)/`dev`/`start` 均不触发。
- 当前无**稳定版** electron-builder 退出范围: latest=26.15.3 / v26=26.15.7 均在范围; 27 仅 alpha (27.0.0-alpha.6)。npm 给的 fix 是主版本降级到 22.14.13(破坏打包配置)。

## 为何不强行 npm override 覆盖

已实测/确认下列 override 会破坏工具链:

- `brace-expansion@5.0.8`: eslint 的 `@eslint/config-array/minimatch` 依赖 `braceExpand`，5.x 改了 API → eslint 启动即崩。已移除该 override。
  - 2026-07-31 复验证(源码 + LIVE 加载双证据): `minimatch@3.1.5` 之 `minimatch.js:10` 写作 `var expand = require('brace-expansion')` 后**直接当函数调用**；旧版(1.1.16 / 2.1.3) CJS entry `module.exports = expandTop` → `require` 结果 `typeof=function`；`5.0.8` CJS entry(`dist/commonjs/index.js`)改为 `exports.expand = expand` → `require` 结果 `typeof=object, keys=[EXPANSION_MAX,EXPANSION_MAX_LENGTH,expand]`。对 `5.0.8` 用旧式直接调用抛 `TypeError: ... is not a function`，仅 `.expand()` 形式可用——而 `minimatch@3.1.5` 用前者，必崩。除顶层外，eslint 链 6 个 + electron-builder 链 4 个旧 brace-expansion 拷贝仍在 `node_modules/<pkg>/node_modules/` 嵌套，全 override 到 5.x 必触发上述 TypeError。结论维持: 强升 5.x 不可行。
- `minimatch@10`: ESM-only，CJS 消费者 (eslint 插件链) 无法 require。
- electron-builder 的传递依赖 (ejs/glob/rimraf/temp/jake) 跨主版本后会破坏打包时调用。

强行覆盖会让 lint 或打包静默失效，风险高于其理论威胁，故不采用。

## 风险评估与决定

这些 advisory 性质为 ReDoS/原型污染/路径穿越，**只在处理对抗性输入时才可利用**。本项目中:

- eslint 插件只扫描本项目自有源码与 globs (非对抗性) → 不可利用。
- electron-builder 只打包本项目自有产物 (非对抗性) → 不可利用。

**结论: 接受(dev-only)，不阻塞; 产出物运行时保持 0 高危。** 上游适配到位后再清零。

## 复查触发条件 (上游到位后即可清零)

1. **eslint 链清零**: `eslint-plugin-react` 发布带 eslint 10 peer 的新版 → 顺带 eslint-plugin-import / jsx-a11y 跟进 → 将 eslint 升回 10.x (lint 仍可用，audit 清)。
2. **electron-builder 链清零**: `electron-builder@27` 进入 stable → 升级即可 (其传递依赖更新至非漏洞版本)。

## 备选清零路径(均未采用，备查)

- patch-package/package.json patch 把旧 brace-expansion 源码直接打 DoS 修复补丁: 维护成本高，每个旧版要单独补，性价比低(Dev-only)。
- 切换 linter 至 Biome / oxlint 等不依赖 eslint 链工具: 项目级改动，超本次范围。

## 验证命令

```powershell
npm audit --omit=dev   # 应为 found 0 vulnerabilities
npm audit              # dev 工具链 23 high (按本文注记接受)
npm run lint           # 应 exit 0 (错误已清，剩余为新规则警告)
tsc --noEmit           # exit 0
```
