// 云端 AI 图像理解:Agnes / Sapiens AI (agnes-2.0-flash 多模态)。
// 直接 fetch OpenAI 兼容的 /v1/chat/completions,vision 模态 = 发 image_url 输入。
// 不下本地模型、不依赖 @xenova/transformers(其实 Next/Turbopack bundle 它时跑不起来)。
// 凭证取自环境变量 AGNES_API_KEY(本地 .env,不入库)。

const AGNES_ENDPOINT = 'https://apihub.agnes-ai.com/v1/chat/completions'
const AGNES_MODEL = 'agnes-2.0-flash'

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

// 与旧 lib/ai/local.ts 的 getAILocalStatus 同形,前端无需改动。
export async function getAIStatus(): Promise<AIStatus> {
  if (!getApiKey()) {
    return { available: false, loading: false, progress: 0, error: '未配置 AGNES_API_KEY' }
  }
  return { available: true, loading: false, progress: 100 }
}

interface AgnesResult {
  success: boolean
  content?: string
  error?: string
}

async function analyzeImage(imageBase64: string, prompt: string): Promise<AgnesResult> {
  const key = getApiKey()
  if (!key) return { success: false, error: '未配置 AGNES_API_KEY' }

  try {
    const ctrl = new AbortController()
    const timeout = setTimeout(() => ctrl.abort(), 60_000)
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
        max_tokens: 400,
      }),
      signal: ctrl.signal,
    })
    clearTimeout(timeout)

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      return { success: false, error: 'Agnes API 错误(' + resp.status + '): ' + errText.slice(0, 200) }
    }

    const data = await resp.json()
    const text: string | undefined = data?.choices?.[0]?.message?.content
    if (!text) return { success: false, error: 'AI 未返回内容' }
    return { success: true, content: text.trim() }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { success: false, error: 'AI 请求超时,请稍后重试' }
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'AI 分析失败',
    }
  }
}

export async function generateDescriptionAgnes(imageBase64: string): Promise<AgnesResult> {
  const prompt = '请用一句通顺的中文描述这张照片的内容,只输出描述本身,不要前缀。'
  const r = await analyzeImage(imageBase64, prompt)
  if (r.success && r.content) {
    // 多行时只取第一行作为描述
    return { success: true, content: r.content.split(/\r?\n/)[0].trim() }
  }
  return r
}

export async function generateTagsAgnes(imageBase64: string): Promise<AgnesResult> {
  const prompt = '请给出5个能描述这张照片的中文标签,用英文逗号分隔,只输出标签不要其他内容。'
  const r = await analyzeImage(imageBase64, prompt)
  if (r.success && r.content) {
    // 取首行,统一英文逗号,去空项,留至多5个
    const firstLine = r.content.split(/\r?\n/)[0]
    const tags = firstLine
      .split(/[,,]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5)
    return { success: true, content: tags.join(',') }
  }
  return r
}
