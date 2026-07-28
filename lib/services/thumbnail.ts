import { execFile } from 'child_process'
import { promisify } from 'util'
import { existsSync, mkdirSync, promises as fsPromises } from 'fs'
import sharp from 'sharp'
import { join, extname, basename, dirname } from 'path'
import ffmpegStatic from 'ffmpeg-static'

const execFileAsync = promisify(execFile)

// sRGB IEC61966-2.1 ICC:让无标签的视频封面也走和原生照片一致的色彩管理路径
const ICC_PATH = 'C:\\Windows\\System32\\spool\\drivers\\color\\sRGB Color Space Profile.icm'

/**
 * 解析可执行的 ffmpeg 二进制路径。处理 Turbopack 把 ffmpeg-static 默认导出改写成
 * `\ROOT\...` 虚拟前缀的打包副作用——校验不通过则回退到项目内真实二进制位置。
 */
function resolveFfmpeg(): string | null {
  const candidates = [
    typeof ffmpegStatic === 'string' ? ffmpegStatic : null,
    join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe'),
    join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  ].filter(Boolean) as string[]
  for (const c of candidates) {
    try { if (existsSync(c)) return c } catch { /* ignore */ }
  }
  return null
}

// 视频缩略图集中放在 public/_videothumbs/，故意不在 public/photos/ 下，
// 避免 sync 扫描器当成照片素材收进来。name 直接复用视频文件主名 + .jpg。
const THUMB_DIR = join(process.cwd(), 'public', '_videothumbs')

/**
 * 给一个本地视频文件抽取第 1 秒的画面作为 jpg 缩略图。
 * 返回 web 可访问路径（如 `/_videothumbs/hello.jpg`），失败返回 null。
 * 该函数偏“重”——同步逻辑调用时要注意：仅对 type=video 且未生成缩略图的项调用。
 */
// 忠实截帧过滤器(HDR→SDR 链):手机 HEVC 10-bit HDR(BT.2020/HLG)直出 JPEG 会偏色/发灰。
//   ① 显式标记输入色彩(BT.2020/HLG)避免 ffmpeg 误判;
//   ② zscale 线性光 + 标准 HLG 场景光(npl=100) 映射,hable 软压 SDR(最接近浏览器/系统渲染,不改色);
//   ③ colorbalance 仅压高光绿(gh=-0.01)+ 微补红(rs=0.01),精准去 HLG 高光固有青/绿偏,不碰中调饱和;
//   ④ curves 柔和高光(master 末点 0.88)清零 clip。出 rgb24 PNG(色域无损)，既供 realsr 输入，又供 sharp 收尾。
const VF_HDR_FF = 'zscale=rin=tv:pin=bt2020:tin=arib-std-b67:min=bt2020nc:t=linear:npl=100:p=bt709,tonemap=tonemap=hable:desat=0,zscale=r=full:p=bt709:t=bt709:m=bt709,format=rgb24,colorbalance=gh=-0.01:rs=0.01,curves=master=0/0 0.75/0.72 1/0.88,scale=w=1920:h=1920:force_original_aspect_ratio=decrease:flags=lanczos'
const VF_SCL_FF = 'scale=w=1920:h=1920:force_original_aspect_ratio=decrease:flags=lanczos,format=rgb24'
const INPUT_COLOR_FF = ['-colorspace', 'bt2020nc', '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67']

// 抽 1 秒一帧(避免纯黑封面);3 段兜底: HDR 链 -> 纯缩放链 -> 从头再试纯缩放链。任意成功即得 rgb24 PNG。
async function extractFaithfulFrame(ffmpegBin: string, videoAbsPath: string, outPng: string): Promise<boolean> {
  const pngTail = ['-frames:v', '1', '-update', '1', '-y', outPng]
  const run = (args: string[]) =>
    execFileAsync(ffmpegBin, args, { timeout: 30_000, windowsHide: true }).then(() => true).catch(() => false)
  let ok = await run(['-ss', '00:00:01', ...INPUT_COLOR_FF, '-i', videoAbsPath, '-vf', VF_HDR_FF, ...pngTail])
  if (!ok) ok = await run(['-ss', '00:00:01', '-i', videoAbsPath, '-vf', VF_SCL_FF, ...pngTail])
  if (!ok) ok = await run(['-i', videoAbsPath, '-vf', VF_SCL_FF, ...pngTail])
  return !!ok && existsSync(outPng)
}
export interface GenOptions {
  /** 阶段1:立即写 1080 忠实帧并保留中间 PNG,跳过超分(供 upgradeVideoThumbnailTo4K 升级用)。 */
  fastFirst?: boolean
}

export async function generateVideoThumbnail(
  videoAbsPath: string,
  thumbWebPath: string,
  opts: GenOptions = {},
): Promise<string | null> {
  const ffmpegBin = resolveFfmpeg()
  if (!ffmpegBin) return null
  // thumbWebPath 形如 /_videothumbs/abc.mp4.jpg，转回磁盘绝对路径
  const thumbAbsPath = join(process.cwd(), 'public', thumbWebPath)
  try {
    mkdirSync(THUMB_DIR, { recursive: true })
  } catch {
    /* 目录已存在则忽略 */
  }
  // 忠实截帧(HDR→SDR 全链):出 rgb24 PNG 色域无损。详解见模块级 extractFaithfulFrame。
  const tmpFaithPng = thumbAbsPath + '.faith.png'
  const ok = await extractFaithfulFrame(ffmpegBin, videoAbsPath, tmpFaithPng)
  if (!ok || !existsSync(tmpFaithPng)) return null
  if (opts.fastFirst) {
    // 阶段1:立即写 1080 忠实帧封面,并保留tmpFaithPng(keepSrc=true)供阶段2超分升级。不清中间 PNG。
    await finalizeToJpg(tmpFaithPng, thumbAbsPath, false, true)
    return thumbWebPath
  }
  // 一步到位:有 realsr 则 4x 超分再下采样到 4K,否则保持 1080。
  const sr = await superResolve(tmpFaithPng)
  await finalizeToJpg(sr.path, thumbAbsPath, sr.upscaled)
  try { if (existsSync(tmpFaithPng)) require('fs').unlinkSync(tmpFaithPng) } catch { /* ignore */ }
  return thumbWebPath
}

/**
 * 生成某视频文件在缩略图目录中的 web 根路径，如 abc.mp4 -> /_videothumbs/abc.mp4.jpg。
 * 主名与扩展名一同保留，避免不同视频主名相同扩展不同时撞名。
 */
export function defaultThumbWebPath(videoFilename: string): string {
  return '/_videothumbs/' + basename(videoFilename) + '.jpg'
}

/**
 * 删除缩略图文件（如果磁盘上还在）。用于 video 行被真正删除时清理孤儿文件。
 */
export function removeThumbnailIfExists(thumbWebPath?: string | null): void {
  if (!thumbWebPath) return
  try {
    const abs = join(process.cwd(), 'public', thumbWebPath)
    if (existsSync(abs)) {
      // 同步 unlink，简单稳妥
      require('fs').unlinkSync(abs)
    }
  } catch {
    /* ignore */
  }
}
/**
 * 阶段2:把阶段1写的 1080 忠实帧封面升级为 4K 真 AI 超分,覆盖同一 jpg(路径不变,DB 也无需改值)。
 * 复用阶段1保留的 tmpFaithPng;若已被清理(进程重启/手动删)则原地重截一帧自力更生。
 * 有 realsr 才升级;否则不覆盖(保持 1080)、返回 false。返回 true 表示已完成 4K 覆盖。
 * 配合 sync.ts 的两阶段编排:先 fastFirst 写 1080 顶上,~2 分钟后本函数覆盖成 4K。
 */
export async function upgradeVideoThumbnailTo4K(
  videoAbsPath: string,
  thumbWebPath: string,
): Promise<boolean> {
  const thumbAbsPath = join(process.cwd(), 'public', thumbWebPath)
  const tmpFaithPng = thumbAbsPath + '.faith.png'
  // 阶段1保留的 PNG 不在则自力重生一帧
  if (!existsSync(tmpFaithPng)) {
    const ffmpegBin = resolveFfmpeg()
    if (!ffmpegBin) return false
    try { mkdirSync(THUMB_DIR, { recursive: true }) } catch { /* ignore */ }
    const ok = await extractFaithfulFrame(ffmpegBin, videoAbsPath, tmpFaithPng)
    if (!ok || !existsSync(tmpFaithPng)) return false
  }
  try {
    const sr = await superResolve(tmpFaithPng)
    if (!sr.upscaled) return false // 无 realsr / 超分失败 -> 保持 1080,不覆盖
    // 4x 超分成功:下采样到 4K 覆盖同一 jpg(superResolve 大图 PNG 由 finalizeToJpg 内部清理)
    await finalizeToJpg(sr.path, thumbAbsPath, true)
    return true
  } finally {
    try { if (existsSync(tmpFaithPng)) require('fs').unlinkSync(tmpFaithPng) } catch { /* ignore */ }
  }
}
/**
 * 解析 realsr-ncnn-vulkan(真 AI 超分)二进制与模型目录。按 环境变量 -> 项目内 tools -> USERPROFILE/.codex/tools 顺序探测;
 * 任一缺失返回 null,主流程优雅退回忠实帧(1080),不阻断封面生成。可经 REALESRGAN_BIN / REALESRGAN_MODELS 覆盖探测。
 */
// 导出供测试探测优先级验证(项目工具优先、env 覆盖、缺失返回 null);实现逻辑不随导出而变。
export function resolveRealsr(): { bin: string; modelsDir: string } | null {
  const candidates = [
    process.env.REALESRGAN_BIN,
    join(process.cwd(), 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe'),
    join(process.env.USERPROFILE || '', '.codex', 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe'),
  ].filter(Boolean) as string[]
  for (const bin of candidates) {
    try {
      if (!existsSync(bin)) continue
      const modelsDir = process.env.REALESRGAN_MODELS || join(dirname(bin), 'models-DF2K_JPEG')
      if (existsSync(modelsDir)) return { bin, modelsDir }
    } catch { /* ignore */ }
  }
  return null
}

/**
 * 对一张忠实截帧 PNG 做真 AI 超分(realsr-ncnn-vulkan,默认 4x)。成功返回超分大图路径(upscaled=true);
 * 缺 realsr 或失败则原样返回输入路径(upscaled=false)。绝不拋错、绝不回退到内联/base64。
 * 倍率可经 THUMB_SUPERRES_SCALE 覆盖(2/3/4)。GPU 约需 2 分钟/张(GTX 1050 @1080p)。
 */
async function superResolve(inputPng: string): Promise<{ path: string; upscaled: boolean }> {
  const r = resolveRealsr()
  if (!r) return { path: inputPng, upscaled: false }
  const scale = Number(process.env.THUMB_SUPERRES_SCALE) || 4
  const outPng = inputPng + '.ups.png'
  try {
    await execFileAsync(r.bin, ['-i', inputPng, '-o', outPng, '-s', String(scale), '-m', r.modelsDir], { timeout: 600_000, windowsHide: true })
    if (existsSync(outPng)) return { path: outPng, upscaled: true }
  } catch { /* 回退到忠实帧:可用封面优于无 */ }
  try { if (existsSync(outPng)) require('fs').unlinkSync(outPng) } catch { /* ignore */ }
  return { path: inputPng, upscaled: false }
}

/**
 * 由 sharp 收尾:可选下采样到 4K(长边 3840,lanczos3 保住超分重建的细节)+ 嵌 sRGB IEC61966-2.1 ICC + mozjpeg 写最终 jpg。
 * 超分 8K -> 4K 是真高清的关键(超分细节压缩进 4K,比直接 2x 插值锐化更锐利自然)。
 * sharp ICC 失败则仅 mozjpeg 兜底(q92) 保住封面可用,绝不阻断生成;完成后顺手清理超分大图 PNG。
 */
async function finalizeToJpg(srcPng: string, dstJpg: string, downscaleTo4K: boolean, keepSrc = false): Promise<void> {
  const tmp = dstJpg + '.tmp'
  let pipe = sharp(srcPng)
  if (downscaleTo4K) pipe = pipe.resize({ width: 3840, height: 3840, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3' })
  try {
    await pipe.withIccProfile(ICC_PATH).jpeg({ quality: 92, mozjpeg: true }).toFile(tmp)
  } catch {
    try { const fb = tmp + '.fb'; await pipe.jpeg({ quality: 92 }).toFile(fb); await fsPromises.rename(fb, tmp) } catch { return /* 极端兜底:不动最终文件 */ }
  }
  try { if (existsSync(dstJpg)) await fsPromises.unlink(dstJpg) } catch { /* ignore */ }
  await fsPromises.rename(tmp, dstJpg)
  try { if (!keepSrc && srcPng !== tmp && srcPng !== dstJpg && existsSync(srcPng)) await fsPromises.unlink(srcPng) } catch { /* ignore */ }
}