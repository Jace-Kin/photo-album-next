import { NextRequest, NextResponse } from 'next/server'
import { generateTagsAgnes, isCloudAIEnabled } from '@/lib/ai/agnes'
import { requireAdmin } from '@/lib/auth'

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  // 云端 AI 隐私开关:关闭时前置拒绝上传。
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
    
    const result = await generateTagsAgnes(imageBase64)
    return NextResponse.json(result, { status: result.success ? 200 : 500 })
  } catch (error) {
    console.error('[api/ai/tags] 生成标签失败:', error);
    return NextResponse.json({
      success: false,
      error: '生成标签失败',
    }, { status: 500 })
  }
}
