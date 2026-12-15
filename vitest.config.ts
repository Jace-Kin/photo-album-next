import { defineConfig } from 'vitest/config'
import path from 'path'

// 最小 vitest 配置:
// - environment: 'node' 为全局默认;需要 DOM 的组件/交互测试用文件头
//   `// @vitest-environment jsdom` 按文件切换(jsdom 29 已装,见 package.json)。
// - pool: 'threads':jsdom 下 worker 启动需加载 DOM 实现,慢盘上 forks 子进程
//   冷启动常超时,线程池免 fork(2026-09-30 更新,原"未装 jsdom"注释已过时)。
// - resolve.alias:让 `@/...` 别名在测试里也能解析,与 tsconfig paths 对齐。
// - testTimeout/hookTimeout:项目跑在 USB 慢盘上,同一批测试的耗时波动可达 20 倍
//   (实测 backup 0.4s~9.5s、settings-ai 2.5s~12s)。默认 5s 会把慢盘 I/O 争用
//   误报成功能失败,必须放宽;真正卡死仍会超时失败。
export default defineConfig({
  test: {
    environment: 'node',
    // threads 而非默认 forks:jsdom 环境下 worker 启动需加载 DOM 实现,
    // 慢盘上子进程冷启动常超时(实测 "Timeout waiting for worker to respond")。
    // 线程池无需再 fork 进程,jsdom 与现有 node 环境测试都能跑。
    pool: 'threads',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    globalSetup: ['tests/global-setup.ts'],
    // Node 26 的全局 localStorage 在未传 --localstorage-file 时不可用，补一个内存实现
    setupFiles: ['tests/setup-localstorage.ts'],
    globals: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
})
