// 云端 AI 图像理解:Agnes / Sapiens AI (agnes-2.5-flash 多模态)。
// 直接 fetch OpenAI 兼容的 /v1/chat/completions,vision 模态 = 发 image_url 输入。
// 不下本地模型、不依赖 @xenova/transformers(其实 Next/Turbopack bundle 它时跑不起来)。
// 凭证取自环境变量 AGNES_API_KEY(本地 .env,不入库)。

const AGNES_ENDPOINT = process.env.AGNES_ENDPOINT || 'https://apihub.agnes-ai.com/v1/chat/completions'
const AGNES_MODEL = process.env.AGNES_MODEL || 'agnes-2.5-flash'
// 视觉请求体大、网络偶发抖动重试
const MAX_RETRIES = 2
// 2.5-flash reasoning 调用单次可能 ~40-50s(max_tokens=8192 时),给足超时避免 AbortError 误杀有效调用。
const REQUEST_TIMEOUT_MS = 120_000
// agnes-2.5-flash 是 reasoning 模型,会先产出 reasoning_content 再产出 content;
// max_tokens 过小会被 reasoning 抢占导致 content 全空(实测 400 时 text_tokens=0)。
// max_tokens 给 reasoning 的预算随 prompt 复杂度浮动:describe 实测 reasoning≈1527,tags 因模型纠结
// "是否某国旗/逗号类型"实测 reasoning≈4728。4096 在 tags 会被占满导致 content 空;8192 实测
// tags(reasoning≈4728)后 content≈11 能收尾。env AGNES_MAX_TOKENS 可覆盖。
const AGNES_MAX_TOKENS = Number(process.env.AGNES_MAX_TOKENS) || 8192

function getApiKey(): string {
  return (
    process.env.AGNES_API_KEY ||
    process.env.AGNES_API_TOKEN ||
    process.env.APIHUB_AGNES_API_KEY ||
    ''
  ).trim()
}

export interface AIStatus {
  available: boolean
  loading: boolean
  progress: number
  error?: string
}

// 前端无需改动(与既有 AIStatus 形状一致)。
export async function getAIStatus(): Promise<AIStatus> {
  if (!getApiKey()) {
    return { available: false, loading: false, progress: 0, error: '未配置 AGNES_API_KEY' }
  }
  return { available: true, loading: false, progress: 100 }
}

export interface AgnesResult {
  success: boolean
  content?: string
  error?: string
}

/** 单次 fetch 到 Agnes vision API；失败抛异常由上层处理。 */
async function callAgnesOnce(imageBase64: string, prompt: string): Promise<string> {
  const key = getApiKey()
  if (!key) throw new Error('未配置 AGNES_API_KEY')

  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    const resp = await fetch(AGNES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      body: JSON.stringify({
        model: AGNES_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageBase64 } },
            ],
          },
        ],
        temperature: 0.3,
        max_tokens: AGNES_MAX_TOKENS,
      }),
      signal: ctrl.signal,
    })

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      throw new Error(`Agnes API 错误(${resp.status}): ${errText.slice(0, 200)}`)
    }

    const data = await resp.json()
    const text: string | undefined = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('AI 未返回内容')
    return text.trim()
  } finally {
    clearTimeout(timeout)
  }
}

async function analyzeImage(imageBase64: string, prompt: string): Promise<AgnesResult> {
  if (!getApiKey()) return { success: false, error: '未配置 AGNES_API_KEY' }

  let lastError = 'AI 分析失败'
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const text = await callAgnesOnce(imageBase64, prompt)
      return { success: true, content: text }
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'AI 分析失败'
      // 不再重试：超时、鉴权错误、模型不存在
      if (error instanceof Error && error.name === 'AbortError') {
        lastError = 'AI 请求超时,请稍后重试'
        break // 超时就不再重试，避免叠加等待
      }
      if (lastError.includes('401') || lastError.includes('404')) break
      // 其他错误（含 "fetch failed" 网络抖动）短暂退避后重试
      if (attempt < MAX_RETRIES) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)))
    }
  }
  console.error('[agnes] analyzeImage 重试耗尽:', lastError)
  return { success: false, error: lastError }
}

export async function generateDescriptionAgnes(imageBase64: string): Promise<AgnesResult> {
  // 英文指令更稳:复杂中文 prompt 在 agnes-2.5-flash 偶尔被当作乱码文本而忽略;
  // 英文指令必遵循,再要求输出中文句,得到一句中文描述。
  const prompt =
    'Describe this photo in one fluent Chinese sentence. Reply with only that Chinese sentence, no quotes, no prefix or explanation.'
  const r = await analyzeImage(imageBase64, prompt)
  if (r.success && r.content) {
    // 多行时只取第一行作为描述
    return { success: true, content: r.content.split(/\r?\n/)[0].trim() }
  }
  return r
}

export async function generateTagsAgnes(imageBase64: string): Promise<AgnesResult> {
  const prompt =
    'Give 5 concise Chinese keyword tags that describe this photo, separated by English commas. Reply with only the comma-separated tags, no numbering, no quotes, no prefix.'
  const r = await analyzeImage(imageBase64, prompt)
  if (r.success && r.content) {
    // 取首行,统一英文逗号,去空项,留至多5个
    // agnes 在中文上下文常返回全角逗号分隔;先统一成半角再拆,避免 5 个标签被当成 1 个。
    const firstLine = r.content.split(/\r?\n/)[0].replace(/\uFF0C/g, ',')
    const tags = firstLine
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5)
    return { success: true, content: tags.join(',') }
  }
  return r
}
