// 云端 AI 单次触发开关(前端共享):"按需开 → 生成 → 立即关"的隐私模型。
// 服务端 describe/tags 路由仍读 DB 持久开关放行(isCloudAIEnabled),这里把它降级为
// "临时窗口"——生成前临时开、生成后立即关回默认关,实现"用完即关,默认不上传"。

const SESSION_KEY = 'agnes-cloud-ai-confirmed'

// 首次隐私确认照片上传智行云 Agnes 做视觉理解;本会话记忆,连续生成不烦。
// 服务端 isCloudAIEnabled 是真正的执法点,这里只是减少前端打断 + 记住用户本会话已同意的隐私边界。
export function confirmCloudAIFirstTime(): boolean {
  if (typeof window === 'undefined') return false
  if (sessionStorage.getItem(SESSION_KEY) === '1') return true
  const ok = window.confirm(
    'AI 生成需将照片临时上传至智行云 Agnes 服务(agnes-2.5-flash)做视觉理解,数据按第三方隐私政策处理。生成完成后立即关闭上传。\n是否继续?'
  )
  if (ok) sessionStorage.setItem(SESSION_KEY, '1')
  return ok
}

// 临时开启/关闭云端 AI 的 DB 持久开关。生成前开 true,生成后关 false。
// 返回是否成功写入,调用方据此决定回滚时是否需要再关(避免误关别人开的)。
export async function setCloudAIEnabled(enabled: boolean): Promise<boolean> {
  try {
    const res = await fetch('/api/settings/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    })
    const data = await res.json()
    return !!data.success
  } catch {
    // 状态接口不可达视为"AI 关闭"(安全默认,避免误启用)
    return false
  }
}