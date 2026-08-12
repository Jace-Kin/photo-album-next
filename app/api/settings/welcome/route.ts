import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'

export async function GET() {
  try {
    const settings = await prisma.settings.findUnique({
      where: { id: 'default' }
    })
    
    return NextResponse.json({
      welcomeMessage: settings?.welcomeMessage || '',
      hasCustomMessage: !!(settings?.welcomeMessage && settings.welcomeMessage.length > 0)
    })
  } catch (error) {
    console.error('Failed to fetch welcome message:', error)
    return NextResponse.json({ welcomeMessage: '', hasCustomMessage: false }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const _auth = requireAdmin(request)
    if (!_auth.ok) {
      return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
    }
    const { welcomeMessage } = await request.json()
    
    const settings = await prisma.settings.upsert({
      where: { id: 'default' },
      update: { welcomeMessage },
      create: { id: 'default', welcomeMessage }
    })
    
    return NextResponse.json({
      success: true,
      welcomeMessage: settings.welcomeMessage
    })
  } catch (error) {
    console.error('Failed to save welcome message:', error)
    return NextResponse.json({ error: '保存失败' }, { status: 500 })
  }
}
