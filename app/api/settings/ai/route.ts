import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'

// 云端 AI 隐私开关切换端点:写操作,必须管理员登录。
// 关闭时即便配了 AGNES_API_KEY,/api/ai/describe|tags 也会前置 403,不外传照片。
export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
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
    // 错误细节仅进服务端日志(可能含 DB 路径/SQL 片段),响应不外泄内部信息
    console.error('[api/settings/ai] 保存云端AI开关失败:', error);
    return NextResponse.json({ success: false, error: '保存失败' }, { status: 500 })
  }
}
