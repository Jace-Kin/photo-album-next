import { NextRequest, NextResponse } from 'next/server'
import {
  getTunnelStatus,
  startNgrok,
  startCloudflared,
  stopNgrok,
  stopCloudflared,
  stopAllTunnels,
  getConfig,
  saveConfig,
} from '@/lib/tunnel-service'
import type { TunnelConfig } from '@/lib/tunnel-service'
import { requireAdmin } from '@/lib/auth'

export async function GET(request: NextRequest) {
  // P0-2 修复:tunnel 状态/配置含 ngrok authtoken,GET 整段要求管理员登录。
  // 修复前 action=config 无鉴权,公开隧道 URL 任意人访问即拿 authtoken 接管所有隧道。
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action')
  
  if (action === 'status') {
    const status = await getTunnelStatus()
    return NextResponse.json({
      success: true,
      ...status,
    })
  }
  
  if (action === 'config') {
    const config = getConfig()
    return NextResponse.json({
      success: true,
      config,
    })
  }
  
  // Default: return full status
  const status = await getTunnelStatus()
  return NextResponse.json({
    success: true,
    ...status,
  })
}

export async function POST(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  try {
    const body = await request.json()
    const { action, tool, port = 3000 } = body
    
    if (action === 'start') {
      if (tool === 'ngrok') {
        const result = await startNgrok(port)
        return NextResponse.json({
          success: result.success,
          url: result.url,
          error: result.error,
        })
      } else if (tool === 'cloudflared') {
        const result = await startCloudflared(port)
        return NextResponse.json({
          success: result.success,
          url: result.url,
          error: result.error,
        })
      } else {
        return NextResponse.json({
          success: false,
          error: '请选择有效的工具'
        }, { status: 400 })
      }
    }
    
    if (action === 'stop') {
      if (tool === 'ngrok') {
        stopNgrok()
        return NextResponse.json({ success: true })
      } else if (tool === 'cloudflared') {
        stopCloudflared()
        return NextResponse.json({ success: true })
      } else if (tool === 'all') {
        stopAllTunnels()
        return NextResponse.json({ success: true })
      } else {
        return NextResponse.json({
          success: false,
          error: '请选择有效的工具'
        }, { status: 400 })
      }
    }
    
    return NextResponse.json({
      success: false,
      error: '未知的操作类型'
    }, { status: 400 })
  } catch (error) {
    console.error('Tunnel API error:', error)
    return NextResponse.json({
      success: false,
      error: '操作失败',
    }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ success: false, error: _auth.error }, { status: _auth.status })
  }
  try {
    const config: TunnelConfig = await request.json()
    saveConfig(config)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to save tunnel config:', error)
    return NextResponse.json({
      success: false,
      error: '保存配置失败',
    }, { status: 500 })
  }
}