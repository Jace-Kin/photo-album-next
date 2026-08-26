import { existsSync, mkdirSync, readFileSync, writeFileSync, openSync, readSync, fstatSync, closeSync, unlinkSync } from 'fs'
import { join, basename, extname } from 'path'

/**
 * 实况动态（Live Photo / Motion Photo）服务。
 *
 * 适用场景：很多手机（Google、小米、三星、华为等安卓原生相机，以及微信/QQ 导出的"mmexport"图片）
 * 把拍摄时的 ~3 秒动态片段以 MP4 形式追加在 JPG 静帧文件尾部，称为 Motion Photo。
 * 浏览器无法直接播放带尾部 MP4 的 .jpg，因此 sync 时把尾部 MP4 抽取成独立 .mp4 文件，
 * 由 PhotoModal 在"实况"模式下播放。
 *
 * 判定依据：JPG 头部 64KB 中的 XMP/EXIF 出现 MotionPhoto / MicroVideo / LivePhoto 标记。
 * 抽取方式：定位内嵌 MP4 的第一个 "ftyp" 盒（box 起点在其前 4 字节 size 字段），
 * 从盒起点到文件末尾整段截取。经验证为标准 H.264+AAC MP4，浏览器可直接播放，无需 ffmpeg 重封装。
 */

// 实况动态抽取出的 mp4 集中放在 public/_motionclips/，故意不在 public/photos/ 下，
// 避免 sync 扫描器当成照片素材收进来。
const MOTION_DIR = join(process.cwd(), 'public', '_motionclips')

// 只读文件头部这么多字节做"是否有动态"判定，避免对每个大文件整体读盘。
const HEAD_BYTES = 64 * 1024

// XMP/EXIF 头部出现的动态标记。任一命中即视为实况照片候选。
const MOTION_MARKERS = ['MotionPhoto', 'MicroVideo', 'LivePhoto'] as const

function readHead(absPath: string): Buffer | null {
  let fd: number | null = null
  try {
    fd = openSync(absPath, 'r')
    const st = fstatSync(fd)
    const len = Math.min(HEAD_BYTES, st.size)
    const buf = Buffer.alloc(len)
    readSync(fd, buf, 0, len, 0)
    return buf
  } catch {
    return null
  } finally {
    if (fd !== null) {
      try { closeSync(fd) } catch { /* ignore */ }
    }
  }
}

/**
 * 快速判断某文件是否为实况照片（含内嵌动态）。仅读头部，成本低。
 * 用于 sync 时筛掉绝大多数普通照片，避免整盘读盘。
 */
export function photoHasLiveMotion(absPath: string): boolean {
  const head = readHead(absPath)
  if (!head) return false
  const str = head.toString('latin1')
  return MOTION_MARKERS.some((m) => str.includes(m))
}

/**
 * 在已加载到内存的文件 Buffer 中定位内嵌 MP4 的第一个 ftyp 盒起点。
 * 返回盒起点字节偏移，未找到返回 -1。
 *
 * ftyp 盒结构：[4 字节 size(uint32 BE)][4 字节 'ftyp'][4 字节 major brand]...
 * 因此盒起点 = 'ftyp' 偏移 - 4。size 应落在合理区间(8..1MB)，借此排除压缩数据里
 * 偶发 "ftyp" 字节假阳性。
 */
function findMotionBoxStart(buf: Buffer): number {
  for (let i = 100; i + 8 <= buf.length; i++) {
    if (
      buf[i] === 0x66 &&
      buf[i + 1] === 0x74 &&
      buf[i + 2] === 0x79 &&
      buf[i + 3] === 0x70
    ) {
      const boxStart = i - 4
      if (boxStart < 0) continue
      let size = 0
      try {
        size = buf.readUInt32BE(boxStart)
      } catch {
        continue
      }
      if (size >= 8 && size <= 1024 * 1024) return boxStart
    }
  }
  return -1
}

/**
 * 给一个本地图片文件抽取内嵌实况动态，写为独立 mp4。
 * 返回 web 可访问路径（如 `/_motionclips/abc.motion.mp4`），失败返回 null。
 * 偏"重"——需把整文件读入内存。sync 调用方只在确认有动态、且尚未生成时才调用。
 */
export function extractLiveMotion(absPath: string, destWebPath: string): string | null {
  let buf: Buffer
  try {
    buf = readFileSync(absPath)
  } catch {
    return null
  }
  const boxStart = findMotionBoxStart(buf)
  if (boxStart < 0) return null
  const clip = buf.subarray(boxStart)
  if (clip.length < 1024) return null
  const destAbs = join(process.cwd(), 'public', destWebPath)
  try {
    mkdirSync(MOTION_DIR, { recursive: true })
    writeFileSync(destAbs, clip)
  } catch {
    // 写入失败返回 null,调用方按"无动态剪辑文件"降级(仅损失实况动效,不影响照片展示)
    return null
  }
  if (!existsSync(destAbs)) return null
  return destWebPath
}

/**
 * 生成某图片在动态剪辑目录中的 web 根路径，如 abc.jpg -> /_motionclips/abc.jpg.motion.mp4。
 * 复制原文件名（含扩展名）后再加 .motion.mp4 后缀，彻底避免与其他可能的同名文件撞名，
 * 与视频缩略图（/_videothumbs/xxx.jpg）的命名思路一致。
 */
export function defaultMotionWebPath(photoFilename: string): string {
  return '/_motionclips/' + basename(photoFilename) + '.motion.mp4'
}

/**
 * 删除动态剪辑文件（如果磁盘上还在）。用于 photo 被真正删除时清理孤儿文件。
 */
export function removeMotionIfExists(webPath?: string | null): void {
  if (!webPath) return
  try {
    const abs = join(process.cwd(), 'public', webPath)
    if (existsSync(abs)) unlinkSync(abs)
  } catch {
    /* ignore */
  }
}

/**
 * 判断某动态剪辑对应磁盘文件是否仍然存在。sync 用它决定是否需要重抽。
 */
export function motionClipFileOk(webPath?: string | null): boolean {
  if (!webPath) return false
  try {
    return existsSync(join(process.cwd(), 'public', webPath))
  } catch {
    return false
  }
}

// 仅为类型完整而保留的简单导出（图片扩展名判定），供 sync 复用。
export const EXTNAME_IMAGE_PATTERN = /\.(jpg|jpeg|png|gif|webp|heic|heif)$/i
export const EXTNAME_VIDEO_PATTERN = /\.(mp4|mov)$/i
