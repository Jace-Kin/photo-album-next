import { NextRequest, NextResponse } from 'next/server'
import { generateTagsLocal } from '@/lib/ai/local'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { imageBase64 } = body
    
    if (!imageBase64) {
      return NextResponse.json({
        success: false,
        error: '缂哄皯图片鏁版嵁',
      }, { status: 400 })
    }
    
    const result = await generateTagsLocal(imageBase64)
    
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成标签失败',
    }, { status: 500 })
  }
}
