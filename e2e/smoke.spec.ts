import { test, expect } from '@playwright/test'

// 核心路径冒烟:首页 → 画廊 → 返回首页。
// 存在动机:2026-08-25 的"生产模式客户端导航全挂"事故 dev 模式完全正常,
// 单测无法覆盖——只有跑真实生产构建的浏览器端到端断言能拦住这类回归。
test('首页进入画廊并返回(核心导航冒烟)', async ({ page }) => {
  await page.goto('/home')
  const startBtn = page.getByRole('button', { name: '开启时光之旅' })
  await expect(startBtn).toBeVisible()

  // 等 React 注水完成再点击:按钮在服务端渲染的 HTML 里已可见,
  // 但注水前没有 onClick 处理器,早点击会被静默吞掉导致 URL 永不跳转。
  // 慢盘 + 并行 worker 下注水耗时可达数秒,这是本用例长期偶发失败的根因。
  await page.waitForFunction(
    () => {
      const el = [...document.querySelectorAll('button')].find((b) =>
        (b.textContent || '').includes('开启时光之旅')
      )
      return !!el && Object.keys(el).some((k) => k.startsWith('__reactFiber'))
    },
    { timeout: 15_000 }
  )

  // 进入画廊
  await startBtn.click()
  await expect(page).toHaveURL(/\/gallery/, { timeout: 15_000 })
  // 照片卡为懒加载,断言至少渲染出第一张即可
  await expect(page.locator('[class*="photo-card"]').first()).toBeVisible({ timeout: 15_000 })

  // 点标题返回首页(GalleryHeader 的 onReturnToWelcome)
  await page.locator('h1').first().click()
  await expect(page).toHaveURL(/\/home/, { timeout: 15_000 })
})
