// 云端 AI 图像理解:Agnes / Sapiens AI (agnes-2.5-flash 多模态)。
// 直接 fetch OpenAI 兼容的 /v1/chat/completions,vision 模态 = 发 image_url 输入。
// 不下本地模型、不依赖 @xenova/transformers(其实 Next/Turbopack bundle 它时跑不起来)。
// 凭证取自环境变量 AGNES_API_KEY(本地 .env,不入库)。

import { prisma } from '@/lib/db'

// 端点固定为官方域名，不读取 .env：服务端请求的 URL 完全不可由外部输入控制，
// 从根上消除 SSRF 面（确有自定义代理需求时请改代码，而不是开放配置）。
const AGNES_ENDPOINT = 'https://apihub.agnes-ai.com/v1/chat/completions'
const AGNES_MODEL = process.env.AGNES_MODEL || 'agnes-2.5-flash'
// 成功路径实测:describe wall≈21-35s,tags wall≈37-48s(prompt 压 reasoning 后)。
// 超期视为 agnes 端卡死,让它快速失败重试新连接(压缩空等),而非空等 120s。
const REQUEST_TIMEOUT_MS = 50_000
// 总尝试 3 次:网络 fetch failed(秒级失败)可用满 3 次;agnes 卡死超时只允许重试 1 次,
// 超过则不再叠加 50s 空等,直接报错。
const MAX_ATTEMPTS = 3
const MAX_TIMEOUT_RETRIES = 1
// agnes-2.5-flash 是 reasoning 模型,会先产出 reasoning_content 再产出 content;
// max_tokens 过小会被 reasoning 抢占导致 content 全空(实测 400 时 text_tokens=0)。
// max_tokens 给 reasoning 的预算随 prompt 复杂度浮动:describe 实测 reasoning≈1527,tags 因模型纠结
// "是否某国旗/逗号类型"实测 reasoning≈4728。4096 在 tags 会被占满导致 content 空;8192 实测
// tags(reasoning≈4728)后 content≈11 能收尾。env AGNES_MAX_TOKENS 可覆盖。
const AGNES_MAX_TOKENS = Number(process.env.AGNES_MAX_TOKENS) || 8192

// 视觉模型不需要原始分辨率:把图片缩到 1280px 内(JPEG q82,典型 100-200KB)再发给 agnes。
// 实测 11MB(1864x4096)图缩到 95KB 后 describe 从 >58s 超时变 22.6s 成功且细节(图案/文字)不丢;
// 缩小载荷既压缩 agnes 处理时延、又避免大 base64 body 上传解析拖累,更不伤准确度——1280px 足读图文。
// sharp 不可用或格式不支持时回退原图,不阻断功能。
let _sharp: typeof import('sharp') | null | false = null
async function getSharp() {
  if (_sharp === false) return null
  if (_sharp) return _sharp
  try { _sharp = require('sharp'); return _sharp } catch { _sharp = false; return null }
}

async function resizeImageForAI(imageBase64: string): Promise<string> {
  const sharp = await getSharp()
  if (!sharp) return imageBase64 // 无 sharp,原样发(功能不阻断)
  try {
    const m = imageBase64.match(/^data:[^;]+;base64,(.+)$/)
    if (!m) return imageBase64 // 非标准 data URI,原样发
    const buf = Buffer.from(m[1], 'base64')
    const out = await (sharp as any)(buf)
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer()
    return 'data:image/jpeg;base64,' + out.toString('base64')
  } catch {
    return imageBase64 // resize 失败(格式不支持等),原样发,功能不阻断
  }
}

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
  enableCloudAI: boolean
}

// available 语义:key 已配置 且 用户已开启云端 AI 开关,缺一则不可用。
// enableCloudAI 透出开关状态;关闭时即便配了 key,服务端也会前置拒绝上传。
export async function getAIStatus(): Promise<AIStatus> {
  const keyConfigured = !!getApiKey()
  let enableCloudAI = false
  try {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } })
    enableCloudAI = !!(settings as { enableCloudAI?: boolean } | null)?.enableCloudAI
  } catch {
    // DB 未就绪按关闭处理(安全默认)
  }
  if (!keyConfigured) {
    return { available: false, enableCloudAI, loading: false, progress: 0, error: '未配置 AGNES_API_KEY' }
  }
  return { available: enableCloudAI, enableCloudAI, loading: false, progress: enableCloudAI ? 100 : 0 }
}

/** 路由前置校验:云端 AI 开关是否开启。关闭时 describe/tags 前置拒绝,即便前端绕过也不上传。 */
export async function isCloudAIEnabled(): Promise<boolean> {
  try {
    const settings = await prisma.settings.findUnique({ where: { id: 'default' } })
    return !!(settings as { enableCloudAI?: boolean } | null)?.enableCloudAI
  } catch {
    return false
  }
}

export interface AgnesResult {
  success: boolean
  content?: string
  error?: string
}

/** 单次 fetch 到 Agnes vision API；失败抛异常由上层处理。 */
async function callAgnesOnce(imageBase64: string, prompt: string, systemPrompt?: string, temperature = 0): Promise<string> {
  const key = getApiKey()
  if (!key) throw new Error('未配置 AGNES_API_KEY')

  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS)
  try {
    // 缩到 1280px 再发:压缩 agnes 处理时延、避免大 body 上传拖累,不伤准确度。
    const aiImage = await resizeImageForAI(imageBase64)
    const resp = await fetch(AGNES_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key,
      },
      body: JSON.stringify({
        model: AGNES_MODEL,
        messages: [
          ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
          {
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: aiImage } },
            ],
          },
        ],
        // 温度由调用方指定:describe 用 0(确定、可缓存);tags 用 0.3(温度 0 在部分图确定性退化空输出)。
        temperature,
        max_tokens: AGNES_MAX_TOKENS,
      }),
      signal: ctrl.signal,
    })

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '')
      throw new Error(`Agnes API 错误(${resp.status}): ${errText.slice(0, 200)}`)
    }

    const data = await resp.json()
    const choice = data?.choices?.[0]
    const text: string | undefined = choice?.message?.content
    if (!text) {
      // 区分截断 vs 模型偶发空回吐,给更明确错误,便于上层重试决策与前端反馈
      throw new Error(choice?.finish_reason === 'length' ? 'AI 思考链超长被截断,请重试' : 'AI 未返回内容')
    }
    return text.trim()
  } finally {
    clearTimeout(timeout)
  }
}

async function analyzeImage(imageBase64: string, prompt: string, systemPrompt?: string, temperature = 0): Promise<AgnesResult> {
  if (!getApiKey()) return { success: false, error: '未配置 AGNES_API_KEY' }

  let lastError = 'AI 分析失败'
  let timeoutRetries = 0
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const text = await callAgnesOnce(imageBase64, prompt, systemPrompt, temperature)
      return { success: true, content: text }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'AI 分析失败'
      // undici fetch failed 会把真实原因(如 ECONNRESET/TLS reset)塞在 error.cause,
      // .message 只有 "fetch failed";捞出 cause 让错误不再黑箱,也便于判断是否值得重试。
      const cause = (error as { cause?: unknown })?.cause
      const causeMsg = cause instanceof Error ? cause.message : typeof cause === 'string' ? cause : ''
      lastError = causeMsg ? (msg + ' (' + causeMsg + ')') : msg

      const isAbort = error instanceof Error && error.name === 'AbortError'
      const isAuth = msg.includes('401') || msg.includes('403')
      const isNotFound = msg.includes('404')

      if (isAbort) {
        // agnes 端慢导致单次超时;新连接或可更快,故超时也重试,
        // 超过 MAX_TIMEOUT_RETRIES 则不再叠加 50s 空等(避免过长的总等待)。
        timeoutRetries++
        lastError = 'AI 处理超时(单次 ' + Math.round(REQUEST_TIMEOUT_MS / 1000) + 's)'
        if (timeoutRetries > MAX_TIMEOUT_RETRIES) break
      } else if (isAuth || isNotFound) {
        break // 鉴权/模型不存在:重试无意义
      }
      // fetch failed / content 空 / 5xx:指数退避后重试(网络抖动恢复需 1-2s)
      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, 1200 * Math.pow(2, attempt)))
      }
    }
  }
  console.error('[agnes] analyzeImage 重试耗尽:', lastError)
  return { success: false, error: lastError }
}

export async function generateDescriptionAgnes(imageBase64: string): Promise<AgnesResult> {
  // 英文指令更稳:复杂中文 prompt 在 agnes-2.5-flash 偶尔被当作乱码文本而忽略;
  // 英文指令必遵循,再要求输出中文句,得到一句中文描述。
  // 加 system message 引导简洁 + 温度 0:实测 reasoning 约 1103、wall 约 21s,确定且可缓存。
  // 图片经 resizeImageForAI 缩到 1280px:大图(11MB 实测)从 >58s 超时变 22.6s 成功,细节不丢。
  const systemPrompt =
    'You are a concise photo describer. Reply immediately in Chinese with one short sentence. Never second-guess or reconsider your answer.'
  const prompt =
    'Describe this photo in one fluent Chinese sentence. Reply with only that Chinese sentence, no quotes, no prefix or explanation.'
  const r = await analyzeImage(imageBase64, prompt, systemPrompt)
  if (r.success && r.content) {
    // 多行时只取第一行作为描述
    return { success: true, content: r.content.split(/\r?\n/)[0].trim().slice(0, 200) }
  }
  return r
}

export async function generateTagsAgnes(imageBase64: string): Promise<AgnesResult> {
  // 收紧 prompt:给 example format 锁定半角逗号输出,禁止纠结是否某国旗等发散思考。
  // 加 system message 引导简洁:实测把 reasoning 从约 4728 降到约 3270、wall 从约 46s 降到约 37s。
  // 温度 0.3(非 0):实测温度 0 在部分图上确定性退化为空 content(finish=stop 但 cLen=0);
  // 提到 0.3 既避开该退化路径、又压缩到约 20s(实测 11MB 图缩后 tags 20.1s 有效输出),准确度无损。
  const systemPrompt =
    'You are a concise image tagger. Reply immediately in Chinese with five keywords joined by half-width commas. Never second-guess or reconsider your answer.'
  const prompt =
    'List the 5 most prominent visual nouns in the image as Chinese keywords, joined by half-width commas. Example format: leaf,road,dog,cloud,fence. Output that single line only. Do not identify flags or debate.'
  const r = await analyzeImage(imageBase64, prompt, systemPrompt, 0.3)
  if (r.success && r.content) {
    // 取首行,统一英文逗号,去空项,留至多5个
    // agnes 在中文上下文常返回全角逗号分隔;先统一成半角再拆,避免 5 个标签被当成 1 个。
    const firstLine = r.content.split(/\r?\n/)[0].replace(/\uFF0C/g, ',')
    const tags = firstLine
      .split(',')
      .map((t) => t.trim().slice(0, 20))
      .filter(Boolean)
      .slice(0, 5)
    return { success: true, content: tags.join(',') }
  }
  return r
}
