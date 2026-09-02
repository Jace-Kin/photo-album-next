// 幻灯片视频的纯配置与时长策略(无任何 Node 依赖,客户端组件可安全引用)。
// 上限与停留时长分档:照片越多,单张停留越短,把片长与编码时间控制在可接受范围
// (总帧数 = n × 停留 × FPS,分档后各档总时长都在 ~6 分钟内,与旧版 100 张×3s 相当)。

export const SLIDESHOW = {
  W: 1920,
  H: 1080,
  FPS: 25,
  PER_PHOTO: 3, // 默认每张停留秒数(≤60 张时的分档值)
  FADE: 0.5, // 转场时长
  MAX_PHOTOS: 250,
}

/** 停留时长分档:数量越多每张越短。边界:60/120/180。 */
export const DURATION_TIERS: Array<{ max: number; sec: number }> = [
  { max: 60, sec: 3.0 },
  { max: 120, sec: 2.5 },
  { max: 180, sec: 2.0 },
  { max: Infinity, sec: 1.5 },
]

/** 按照片数量解析每张停留秒数(FADE 必须小于停留,分档最小 1.5s > 0.5s ✓)。 */
export function resolvePerPhoto(n: number): number {
  return DURATION_TIERS.find((t) => n <= t.max)?.sec ?? DURATION_TIERS[DURATION_TIERS.length - 1].sec
}

/** 成片时长(秒):首张停留 + (n-1) × (停留 - 转场)。 */
export function estimateDurationSec(n: number, perPhoto: number, fade = SLIDESHOW.FADE): number {
  if (n <= 0) return 0
  if (n === 1) return perPhoto
  return (n - 1) * (perPhoto - fade) + perPhoto
}
