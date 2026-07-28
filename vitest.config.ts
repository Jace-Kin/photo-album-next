import { defineConfig } from 'vitest/config'
import path from 'path'

// 最小 vitest 配置:
// - environment: 'node':所有现有测试 + 新增 sync/theme 测试都是纯逻辑/CSS 文本,
//   不依赖 DOM;固定 node 避免 vitest 在 worker 启动期默认尝试 import jsdom
//   (项目未装 jsdom,会阻塞 forks worker)。
// - resolve.alias:让 `@/...` 别名在测试里也能解析,与 tsconfig paths 对齐。
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
})
