import { NextResponse } from 'next/server'
import { getAILocalStatus } from '@/lib/ai/local'

export async function GET() {
  try {
    const status = await getAILocalStatus()
    return NextResponse.json({
      success: true,
      status,
    })
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '获取 AI 服务状态失败,'
    }, { status: 500 })
  }
}
