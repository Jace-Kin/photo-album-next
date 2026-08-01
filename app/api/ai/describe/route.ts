import { NextRequest, NextResponse } from 'next/server'
import { generateDescriptionAgnes } from '@/lib/ai/agnes'
import { isAuthenticated } from '@/lib/auth'

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) {
    return NextResponse.json({ success: false, error: '需要管理员登录' }, { status: 401 })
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
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成描述失败',
    }, { status: 500 })
  }
}
