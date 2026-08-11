import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

// 云端 AI 隐私开关切换端点:写操作,必须管理员登录。
// 关闭时即便配了 AGNES_API_KEY,/api/ai/describe|tags 也会前置 403,不外传照片。
export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ success: false, error: '需要管理员登录' }, { status: 401 })
  }
  try {
    const { enabled } = await request.json()
    if (typeof enabled !== 'boolean') {
      return NextResponse.json({ success: false, error: '参数 enabled 必须为布尔值' }, { status: 400 })
    }
    await prisma.settings.upsert({
      where: { id: 'default' },
      update: { enableCloudAI: enabled } as { enableCloudAI: boolean },
      create: { id: 'default', enableCloudAI: enabled } as { id: string; enableCloudAI: boolean },
    })
    return NextResponse.json({ success: true, enableCloudAI: enabled })
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : '保存失败' }, { status: 500 })
  }
}
