// AI 返回入库前校验:剥离控制字符 + 截断到合理长度/数量,
// 挡住模型跑题或异常输出污染数据(description<=200;tag<=20、<=8 个)。
// 纯函数,无副作用,可独立单测。

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F\u0080-\u009F]/g

export function sanitizeDescription(value: unknown): string | null {
  if (value == null) return null
  const t = String(value).replace(CONTROL_CHARS_RE, '').trim()
  return t.slice(0, 200) || null
}

export function sanitizeTagNames(tags: { name: string }[] | null | undefined): { name: string }[] {
  if (!tags) return []
  return tags
    .map((t) => ({ name: String((t && t.name) || '').replace(CONTROL_CHARS_RE, '').trim().slice(0, 20) }))
    .filter((t) => t.name)
    .slice(0, 8)
}
