import { NextResponse } from 'next/server'

export async function GET() {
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
    } catch (error) {
      ngrokStatus.error = '无法连接ngrok API';
    }

    return NextResponse.json(ngrokStatus);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '获取ngrok状态失败' },
      { status: 500 }
    );
  }
}