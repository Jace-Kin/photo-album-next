import { NextResponse } from 'next/server'
import { getAIStatus } from '@/lib/ai/agnes'

export async function GET() {
  try {
    const status = await getAIStatus()
    return NextResponse.json({
      success: true,
      status,
    })
  } catch (error) {
    // 错误细节仅进服务端日志(可能含 DB 路径等内部信息),响应不外泄
    console.error('[api/ai/status] 获取状态失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取 AI 服务状态失败'
    }, { status: 500 })
  }
}