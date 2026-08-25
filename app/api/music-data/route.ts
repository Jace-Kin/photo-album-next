import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { requireAdmin } from '@/lib/auth'

// 音乐播放器数据持久化接口
// 存储收藏歌曲、本地音乐等数据到 JSON 文件，确保重启服务器后数据不丢失
// 写操作(POST/DELETE)走 requireAdmin:本机/内网放行,公网/隧道需管理员令牌。
// GET 保持开放——家庭成员免登录浏览需要读收藏列表。

const DATA_DIR = path.join(process.cwd(), '.data')
const DATA_FILE = path.join(DATA_DIR, 'music-player.json')

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true })
  } catch {
    // ignore
  }
}

async function readData(): Promise<Record<string, unknown>> {
  try {
    await ensureDataDir()
    const raw = await fs.readFile(DATA_FILE, 'utf-8')
    return JSON.parse(raw)
  } catch (error) {
    // 文件不存在属正常首启;存在但损坏/不可读必须留痕,否则收藏"莫名清空"无从排查
    if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.error('[music-data] 读取持久化文件失败,返回空数据:', error)
    }
    return {}
  }
}

async function writeData(data: Record<string, unknown>): Promise<void> {
  try {
    await ensureDataDir()
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')
  } catch (error) {
    // 写失败 = 用户收藏静默丢失,绝不能无声吞掉
    console.error('[music-data] 写入持久化文件失败,本次修改未保存:', error)
  }
}

export async function GET() {
  const data = await readData()
  return NextResponse.json(data)
}

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  try {
    const body = await request.json()
    const { key, value } = body as { key: string; value: unknown }
    if (!key) {
      return NextResponse.json({ error: 'Missing key' }, { status: 400 })
    }
    const data = await readData()
    data[key] = value
    await writeData(data)
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to save data' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  try {
    const { searchParams } = new URL(request.url)
    const key = searchParams.get('key')
    if (!key) {
      return NextResponse.json({ error: 'Missing key' }, { status: 400 })
    }
    const data = await readData()
    delete data[key]
    await writeData(data)
    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete data' }, { status: 500 })
  }
}