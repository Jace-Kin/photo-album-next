import { defineConfig } from '@playwright/test'

// E2E 冒烟测试配置。与 vitest 隔离:单测在 tests/(*.test.ts),E2E 在 e2e/(*.spec.ts)。
// webServer.reuseExistingServer:本地已有生产服务器(慢盘常驻)时直接复用;
// CI 无服务器则自行 `npm run start`(前置 build 步骤已产出 .next)。
// channel:'chrome' 使用系统 Chrome,免下载 Playwright 浏览器二进制
// (GitHub ubuntu runner 预装 Chrome;本机也已安装)。
// globalSetup 先预热 /home 与 /gallery:webServer 只探测端口是否响应,
// 首次真实渲染要付的代价(页面数据 + next/image 优化)会全落在第一个用例头上,
// 冷启动下 30s 根本不够(实测 page.goto 直接超时)。
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // 慢盘冷启动余量:实测热服务器下 5s、冷启动首次访问可超 30s。
  timeout: 90_000,
  // 本地也重试,不再只在 CI:慢盘抖动导致的偶发失败重试一次即可救回。
  retries: 1,
  globalTimeout: 300_000,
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
