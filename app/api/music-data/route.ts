import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

// 音乐播放器数据持久化接口
// 存储收藏歌曲、本地音乐等数据到 JSON 文件，确保重启服务器后数据不丢失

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
  } catch {
    return {}
  }
}

async function writeData(data: Record<string, unknown>): Promise<void> {
  try {
    await ensureDataDir()
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')
  } catch {
    // ignore
  }
}

export async function GET() {
  const data = await readData()
  return NextResponse.json(data)
}

export async function POST(request: NextRequest) {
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