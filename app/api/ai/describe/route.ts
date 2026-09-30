import { NextRequest, NextResponse } from 'next/server'
import { generateDescriptionAgnes, isCloudAIEnabled } from '@/lib/ai/agnes'
import { requireAdmin } from '@/lib/auth'

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  // 云端 AI 隐私开关:关闭时前置拒绝上传,避免即便前端绕过也外传照片。
  if (!(await isCloudAIEnabled())) {
    return NextResponse.json({ success: false, error: '云端 AI 未开启,请在编辑面板首次确认后开启' }, { status: 403 })
  }
  try {
    const body = await request.json()
    const { imageBase64 } = body
    
    if (!imageBase64) {
      return NextResponse.json({
        success: false,
        error: '缺少图片数据',
      }, { status: 400 })
    }
    
    const result = await generateDescriptionAgnes(imageBase64)
    // 失败时返回 500 让前端能区分网络错误和成功(原实现返回 200 导致前端误判)。
    return NextResponse.json(result, { status: result.success ? 200 : 500 })
  } catch (error) {
    console.error('[api/ai/describe] 生成描述失败:', error);
    return NextResponse.json({
      success: false,
      error: '生成描述失败',
    }, { status: 500 })
  }
}
