// AI 错误友好化:把 agnes / 网络层技术性错误映射成用户可理解的中文提示。
// 纯函数,客户端安全,不依赖任何服务端模块。
export function friendlyAIError(raw: string | Error | undefined | null): string {
  if (!raw) return 'AI 处理失败,请重试'
  const msg = typeof raw === 'string' ? raw : raw instanceof Error ? raw.message : String(raw)
  // 顺序:超时 > 网络断连 > 鉴权 > 限速 > 服务端 > 空内容 > 截断 > 兜底
  if (/超时|timeout|aborted/i.test(msg)) return 'AI 响应较慢,请稍后重试'
  if (/fetch failed|other side closed|ECONNRESET|ECONNREFUSED|ENOTFOUND|socket hang up|network/i.test(msg))
    return '网络连接异常,请重试'
  if (/401|403|未配置.*KEY|凭证|鉴权|auth/i.test(msg)) return 'AI 服务未配置或凭证异常,请联系管理员'
  if (/429|rate limit|too many|频繁/i.test(msg)) return 'AI 请求过于频繁,请稍后再试'
  if (/5\d\d|internal server|unavailable|服务暂时/i.test(msg)) return 'AI 服务暂时不可用,请稍后重试'
  if (/未返回内容|empty/i.test(msg)) return 'AI 暂时无法分析此图,请重试'
  if (/截断|超长/i.test(msg)) return 'AI 思考时间过长,请重试'
  if (msg.length > 80) return msg.slice(0, 80) + '...'
  return msg
}