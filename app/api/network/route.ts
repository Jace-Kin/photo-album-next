import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'

// 隧道状态探测(管理员):返回 ngrok 运行状态与公网 URL。
// 曾以匿名 GET 暴露,任何访客都能枚举出你的公网隧道入口地址——
// 隧道属管理面能力,收敛为管理员可见。
export async function GET(request: NextRequest) {
  const _auth = requireAdmin(request)
  if (!_auth.ok) {
    return NextResponse.json({ running: false, url: null, error: '需要管理员登录' }, { status: _auth.status })
  }

  try {
    const ngrokStatus = {
      running: false,
      url: null as string | null,
      error: null as string | null,
    };

    try {
      const ngrokResponse = await fetch('http://127.0.0.1:4040/api/tunnels');
      const data = await ngrokResponse.json();

      if (data.tunnels && data.tunnels.length > 0) {
        const tunnel = data.tunnels[0];
        ngrokStatus.running = true;
        ngrokStatus.url = tunnel.public_url;
      } else {
        ngrokStatus.error = 'ngrok未运行';
      }
    } catch {
      ngrokStatus.error = '无法连接ngrok API';
    }

    return NextResponse.json(ngrokStatus);
  } catch (error) {
    // 错误细节仅进服务端日志,响应不外泄内部信息
    console.error('[api/network] 获取隧道状态失败:', error);
    return NextResponse.json({ error: '获取ngrok状态失败' }, { status: 500 });
  }
}
