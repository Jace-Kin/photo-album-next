import { defineConfig } from '@playwright/test'

// E2E 冒烟测试配置。与 vitest 隔离:单测在 tests/(*.test.ts),E2E 在 e2e/(*.spec.ts)。
// webServer.reuseExistingServer:本地已有生产服务器(慢盘常驻)时直接复用;
// CI 无服务器则自行 `npm run start`(前置 build 步骤已产出 .next)。
// channel:'chrome' 使用系统 Chrome,免下载 Playwright 浏览器二进制
// (GitHub ubuntu runner 预装 Chrome;本机也已安装)。
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:3000',
    channel: 'chrome',
    headless: true,
  },
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
