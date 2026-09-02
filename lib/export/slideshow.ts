import sharp from 'sharp'
import { spawn } from 'child_process'
import { promises as fs } from 'fs'
import path from 'path'
import ffmpegPath from 'ffmpeg-static'
import { SLIDESHOW, resolvePerPhoto } from './slideshow-config'

// 幻灯片视频(方案 D):照片序列 → Ken Burns 缓推 + 交叉淡切的 1080p MP4。
// 管线:sharp 预归一化为 2400×1350 cover 裁切 JPEG(给 zoompan 留放大余量)→
// ffmpeg zoompan 生成运动帧 + xfade 链式转场 → libx264。
// 无音轨(v1);上限与停留时长分档见 ./slideshow-config(照片越多单张越短,控制片长)。

export { SLIDESHOW, resolvePerPhoto } from './slideshow-config'

const TRANSITIONS = ['fade', 'smoothleft', 'circleopen']

/** 构建 zoompan+xfade 滤镜链。n=照片数。 */
export function buildFilterScript(
  n: number,
  cfg = SLIDESHOW,
): { script: string; mapLabel: string; totalSec: number } {
  const frames = Math.round(cfg.PER_PHOTO * cfg.FPS)
  const parts: string[] = []
  for (let i = 0; i < n; i++) {
    // 2x 上采样后缓推,减小 zoompan 抖动;中心放大到 1.12x
    parts.push(
      `[${i}:v]scale=${cfg.W * 2}:${cfg.H * 2},` +
        `zoompan=z='min(zoom+0.0006,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'` +
        `:d=${frames}:s=${cfg.W}x${cfg.H}:fps=${cfg.FPS},setsar=1[v${i}]`,
    )
  }
  let acc = 'v0'
  if (n === 1) {
    return { script: parts.join(';\n'), mapLabel: '[v0]', totalSec: cfg.PER_PHOTO }
  }
  const step = cfg.PER_PHOTO - cfg.FADE
  for (let k = 1; k < n; k++) {
    const out = `x${k}`
    const trans = TRANSITIONS[(k - 1) % TRANSITIONS.length]
    const offset = (k * step).toFixed(2) // 第 k 次合并:已积累 (k-1)*step+L,减 FADE 即 k*step
    parts.push(`[${acc}][v${k}]xfade=transition=${trans}:duration=${cfg.FADE}:offset=${offset}[${out}]`)
    acc = out
  }
  const totalSec = (n - 1) * step + cfg.PER_PHOTO
  return { script: parts.join(';\n'), mapLabel: `[${acc}]`, totalSec }
}

/** 预归一化:cover 裁切到 2400×1350 JPEG(zoompan 的放大余量)。返回按输入顺序的文件路径列表。
 * 单张失败跳过(坏文件不毁任务),返回前过滤空洞(会审 P2-9)。 */
export async function normalizeImages(
  photos: Array<{ id: string; path: string }>,
  absPathOf: (webPath: string) => string,
  workDir: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  await fs.mkdir(workDir, { recursive: true })
  // 4 并发(sharp 走 libuv 线程池):串行 100 张需 30~50s,并发后 ~10s
  const CONCURRENCY = 4
  const out: (string | undefined)[] = new Array(photos.length)
  let cursor = 0
  let done = 0
  let failed = 0
  async function worker() {
    while (cursor < photos.length) {
      const seq = cursor++
      const target = path.join(workDir, `img_${seq}.jpg`)
      try {
        await sharp(absPathOf(photos[seq].path))
          .rotate()
          .resize(2400, 1350, { fit: 'cover', position: 'attention' })
          .jpeg({ quality: 88 })
          .toFile(target)
        out[seq] = target
      } catch (error) {
        failed++
        console.warn(`[slideshow] 素材跳过 ${photos[seq].path}:`, (error as Error).message)
      }
      done++
      onProgress?.(done, photos.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, photos.length) }, worker))
  const clean = out.filter((p): p is string => !!p)
  if (clean.length === 0) throw new Error('所有照片均无法读取,无法生成幻灯片')
  if (failed > 0) console.warn(`[slideshow] 共跳过 ${failed} 张`)
  return clean
}

/**
 * 编码幻灯片视频。onProgress(0~1) 由 ffmpeg out_time_us 解析。
 * perPhoto:每张停留秒数(缺省用 SLIDESHOW.PER_PHOTO;调用方应传 resolvePerPhoto(n) 的分档值)。
 * 返回 { totalSec, actualSec }。
 */
export async function encodeSlideshow(
  imagePaths: string[],
  outPath: string,
  workDir: string,
  onProgress?: (ratio: number) => void,
  perPhoto?: number,
): Promise<{ totalSec: number; actualSec: number }> {
  const cfg = perPhoto ? { ...SLIDESHOW, PER_PHOTO: perPhoto } : SLIDESHOW
  const { script, mapLabel, totalSec } = buildFilterScript(imagePaths.length, cfg)
  const scriptFile = path.join(workDir, 'filter.txt')
  await fs.writeFile(scriptFile, script, 'utf-8')

  const args: string[] = ['-y']
  for (const img of imagePaths) args.push('-i', img)
  args.push(
    '-filter_complex_script',
    scriptFile,
    '-map',
    mapLabel,
    '-c:v',
    'libx264',
    '-crf',
    '23',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:2',
    '-nostats',
    outPath,
  )

  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegPath as string, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    let actualSec = 0
    // watchdog:10 分钟无进度输出视为挂起,强杀兜底(会审 P2-7)
    let lastProgress = Date.now()
    const watchdog = setInterval(() => {
      if (Date.now() - lastProgress > 10 * 60 * 1000) {
        ff.kill('SIGKILL')
      }
    }, 30_000)
    ff.stderr.on('data', (c: Buffer) => {
      stderr += c.toString()
      lastProgress = Date.now()
      for (const line of stderr.split('\n')) {
        const m = line.match(/out_time_us=(\d+)/)
        if (m) {
          actualSec = Number(m[1]) / 1e6
          onProgress?.(Math.min(0.99, actualSec / totalSec))
        }
      }
      stderr = stderr.slice(stderr.lastIndexOf('\n') + 1) // 只留未解析尾巴
    })
    ff.on('error', (e) => { clearInterval(watchdog); reject(e) })
    ff.on('close', (code) => {
      clearInterval(watchdog)
      if (code === 0) {
        onProgress?.(1)
        resolve({ totalSec, actualSec })
      } else {
        reject(new Error(`ffmpeg 编码失败 code=${code}: ${stderr.slice(-300)}`))
      }
    })
  })
}
