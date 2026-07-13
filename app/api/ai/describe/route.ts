import { NextRequest, NextResponse } from 'next/server'
import { generateDescriptionLocal } from '@/lib/ai/local'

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
    
    const result = await generateDescriptionLocal(imageBase64)
    
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '生成鎻忚堪失败',
    }, { status: 500 })
  }
}
