import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import path from 'path'

// 提升一个可控的"文件存在集合",供被 vi.mock 的 fs.existsSync 读取。
// resolveRealsr() 是纯逻辑 + fs.existsSync 探测,这里精准控制哪些路径"存在",
// 验证 4 倍超分到底走哪条候选(env / 项目内 tools / ~/.codex 兜底),不依赖真磁盘与 GPU。
const { mockExists } = vi.hoisted(() => {
  const mockExists = new Set<string>()
  return { mockExists }
})

// 隔离重 IO 依赖:sharp / ffmpeg-static 在 node 测试环境里无需真实加载,
// 用空实现阻止 native binding 拖慢/阻塞 import;fs 仅替换 existsSync。
vi.mock('fs', async (orig) => {
  const actual = (await orig()) as any
  return { ...actual, existsSync: (p: string) => mockExists.has(p) }
})
vi.mock('sharp', () => ({ default: {} }))
vi.mock('ffmpeg-static', () => ({ default: '' }))

import { defaultThumbWebPath, resolveRealsr } from '@/lib/services/thumbnail'

// 真实 cwd + USERPROFILE,用于构造候选路径(与 resolveRealsr 内部一致)。
const cwd = process.cwd()
const userprofile = process.env.USERPROFILE || ''

describe('defaultThumbWebPath - 视频封面 web 路径契约', () => {
  it('主名 + 扩展一同保留(abc.mp4 -> /_videothumbs/abc.mp4.jpg)', () => {
    expect(defaultThumbWebPath('abc.mp4')).toBe('/_videothumbs/abc.mp4.jpg')
  })
  it('.mov 同样映射', () => {
    expect(defaultThumbWebPath('clip.MOV')).toBe('/_videothumbs/clip.MOV.jpg')
  })
  it('主名相同、扩展不同的视频不会撞同一封面文件', () => {
    expect(defaultThumbWebPath('a.mp4')).not.toBe(defaultThumbWebPath('a.mov'))
  })
  it('含路径分隔符的输入只取主名,不向上逃逸缩略图目录', () => {
    expect(defaultThumbWebPath('/tmp/sub/x.mp4')).toBe('/_videothumbs/x.mp4.jpg')
  })
})

describe('resolveRealsr - 4x 超分探测优先级', () => {
  beforeEach(() => {
    mockExists.clear()
    delete process.env.REALESRGAN_BIN
    delete process.env.REALESRGAN_MODELS
  })
  afterEach(() => {
    mockExists.clear()
    delete process.env.REALESRGAN_BIN
    delete process.env.REALESRGAN_MODELS
  })

  it('env REALESRGAN_BIN 优先于项目内 tools 与 ~/.codex', () => {
    const envBin = path.join(cwd, 'mock-env', 'realsr.exe')
    const envModels = path.join(path.dirname(envBin), 'models-DF2K_JPEG')
    const projBin = path.join(cwd, 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    const homeBin = path.join(userprofile, '.codex', 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    process.env.REALESRGAN_BIN = envBin
    // 三条候选全都"存在",应命中 env
    mockExists.add(envBin)
    mockExists.add(envModels)
    mockExists.add(projBin)
    mockExists.add(homeBin)
    const r = resolveRealsr()
    expect(r?.bin).toBe(envBin)
    expect(r?.modelsDir).toBe(envModels)
  })

  it('无 env 时,项目内 tools 优先于 USERPROFILE/.codex 兜底', () => {
    const projBin = path.join(cwd, 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    const projModels = path.join(path.dirname(projBin), 'models-DF2K_JPEG')
    const homeBin = path.join(userprofile, '.codex', 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    mockExists.add(projBin)
    mockExists.add(projModels)
    mockExists.add(homeBin)
    const r = resolveRealsr()
    expect(r?.bin).toBe(projBin)
  })

  it('bin 存在但 modelsDir 不存在 -> 返回 null(不报错,主流程优雅退回 1080)', () => {
    const projBin = path.join(cwd, 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    mockExists.add(projBin)
    // 模型目录不加入 mockExists
    expect(resolveRealsr()).toBeNull()
  })

  it('三处候选全不存在 -> 返回 null(不报错)', () => {
    expect(resolveRealsr()).toBeNull()
  })

  it('env 缺失、仅 USERPROFILE/.codex 兜底存在 -> 命中兜底', () => {
    const homeBin = path.join(userprofile, '.codex', 'tools', 'realsr', 'realsr-ncnn-vulkan-20220728-windows', 'realsr-ncnn-vulkan.exe')
    const homeModels = path.join(path.dirname(homeBin), 'models-DF2K_JPEG')
    mockExists.add(homeBin)
    mockExists.add(homeModels)
    const r = resolveRealsr()
    expect(r?.bin).toBe(homeBin)
  })
})
