import { NextRequest, NextResponse } from 'next/server'
import { generateTagsAgnes } from '@/lib/ai/agnes'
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
    
    const result = await generateTagsAgnes(imageBase64)
    return NextResponse.json(result, { status: result.success ? 200 : 500 })
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成标签失败',
    }, { status: 500 })
  }
}
