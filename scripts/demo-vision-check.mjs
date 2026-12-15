#!/usr/bin/env node
/**
 * 用视觉 API 核验联系表 / 单张图片。密钥只从环境变量读取，绝不写入仓库。
 *
 * 用法:
 *   AGNES_API_KEY=xxx node scripts/demo-vision-check.mjs --sheet <图片> --out <json> [--mode classify|describe]
 */
import fs from 'node:fs/promises'
import path from 'node:path'

const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}
const SHEET = getArg('--sheet')
const OUT = getArg('--out')
const MODE = getArg('--mode') || 'classify'
if (!SHEET || !OUT) {
  console.error('用法: AGNES_API_KEY=xxx node scripts/demo-vision-check.mjs --sheet <图片> --out <json> [--mode classify|describe]')
  process.exit(1)
}

const API_KEY = process.env.AGNES_API_KEY
if (!API_KEY) {
  console.error('缺少 AGNES_API_KEY 环境变量')
  process.exit(1)
}

const endpoint = new URL('https://apihub.agnes-ai.com/v1/chat/completions')
if (endpoint.protocol !== 'https:' || endpoint.hostname !== 'apihub.agnes-ai.com') {
  throw new Error('视觉 API 地址不在白名单')
}

const b64 = (await fs.readFile(SHEET)).toString('base64')
const AGE_PROMPT = `这是一张带编号的拼图，每格左上角有黑色底、白色数字编号。请逐格估计画面中“最小儿童”的年龄，并输出，每格一行，严格使用格式：编号|类别|一句话描述。
类别只能是：
A = 0-1 岁（婴儿）
B = 1-2 岁
C = 2-3 岁
D = 3-4 岁
E = 4 岁及以上 / 学龄儿童
F = 没有儿童，或完全无法判断
要求：有多个孩子时取最小那个；必须覆盖全部编号，按编号升序输出，不要解释、不要开场白、不要 markdown。`

const prompt = MODE === 'age'
  ? AGE_PROMPT
  : MODE === 'classify'
  ? `这是一张 ${'5x5'} 拼图，每格左上角有黑色底、白色数字编号。请逐格判断并输出，每格一行，严格使用格式：编号|类别|一句话描述。
类别只能是：
A = 0-3 岁婴幼儿（含 3 岁左右的学步儿；婴儿手脚特写、亲子照中的婴儿也算）
B = 明显 4 岁及以上（幼儿园中大班、学龄儿童、少年）
C = 没有儿童（只有成人、动物、物体、风景、文字等）
D = 不适合作为公开演示素材（裸露、洗澡、医疗影像、恐怖、暴力、模糊到无法辨认、非真实照片）
要求：2-3 岁的幼儿请判 A，不要因为“看起来像幼儿”就判 B；必须覆盖全部编号，按编号升序输出，不要解释、不要开场白、不要 markdown。`
  : `请用中文简洁描述这张图片的内容：是否出现儿童、大致年龄、画面主体、是否适合作为公开的婴幼儿影集演示素材。不要开场白，不要 markdown。`

const body = JSON.stringify({
  model: 'agnes-3.0-flash',
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + b64 } },
    ],
  }],
  max_tokens: MODE === 'classify' || MODE === 'age' ? 2200 : 400,
  temperature: 0,
})

let lastError = null
for (let attempt = 0; attempt < 3; attempt++) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body,
      signal: AbortSignal.timeout(120000),
    })
    const text = await res.text()
    if (!res.ok) throw new Error(`HTTP ${res.status} ${text.slice(0, 300)}`)
    const json = JSON.parse(text)
    const content = json?.choices?.[0]?.message?.content
    if (typeof content !== 'string' || !content.trim()) throw new Error('空响应')
    const parsed = []
    if (MODE === 'classify' || MODE === 'age') {
      const re = MODE === 'age'
        ? /^\s*(\d{1,3})\s*(?:[|｜]|\s)\s*([A-F])\s*(?:[|｜]\s*)?(.*)$/gm
        : /^\s*(\d{1,3})\s*(?:[|｜]|\s)\s*([ABCD])\s*(?:[|｜]\s*)?(.*)$/gm
      let m
      while ((m = re.exec(content)) !== null) {
        parsed.push({ number: Number(m[1]), category: m[2], note: m[3].trim() })
      }
    }
    const outPath = path.resolve(OUT)
    await fs.mkdir(path.dirname(outPath), { recursive: true })
    await fs.writeFile(outPath, JSON.stringify({ sheet: SHEET, mode: MODE, raw: content, parsed }, null, 2), 'utf8')
    console.log(`OK -> ${OUT} (parsed ${parsed.length}/${MODE === 'classify' ? 25 : '-'} tiles)`)
    console.log(content.slice(0, 1200))
    process.exit(0)
  } catch (e) {
    lastError = e
    console.warn(`attempt ${attempt + 1} failed: ${e.message}`)
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
  }
}
throw lastError
