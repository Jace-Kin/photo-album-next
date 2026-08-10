import { ImageResponse } from 'next/og'
import { NextRequest } from 'next/server'

export const runtime = 'edge'
export const revalidate = 3600

const primaryColor = '#f5b8b7'

function renderAgeAge(totalMonths: number) {
  if (totalMonths <= 0) return '—'
  const years = Math.floor(totalMonths / 12)
  const m = totalMonths % 12
  const parts = []
  if (years >= 1) {
    parts.push(<span key="y" style={{ fontSize: '30px', fontWeight: 'bold', color: primaryColor }}>{years}</span>)
    parts.push(<span key="ys" style={{ fontSize: '14px', fontWeight: 'normal', color: primaryColor, marginLeft: '2px' }}>岁</span>)
  }
  if (m >= 1) {
    parts.push(<span key="m" style={{ fontSize: '30px', fontWeight: 'bold', color: primaryColor, marginLeft: (years >= 1 ? '6px' : '0') }}>{m}</span>)
    parts.push(<span key="ms" style={{ fontSize: '14px', fontWeight: 'normal', color: primaryColor, marginLeft: '2px' }}>个月</span>)
  }
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', whiteSpace: 'nowrap' }}>
      {parts}
    </div>
  )
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)

  const title = searchParams.get('title') || "XiXi's Growth Journey"
  const subtitle = searchParams.get('subtitle') || '成长影集'
  const count = searchParams.get('count') || '0'
  const monthsStr = searchParams.get('months') || ''

  const backgroundColor = '#fef7f7'

  return new ImageResponse(
    (
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: backgroundColor,
          padding: '40px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '20px',
            padding: '40px 60px',
            backgroundColor: 'white',
            boxShadow: '0 20px 60px rgba(245, 184, 183, 0.3)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '20px',
            }}
          >
            <div
              style={{
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                backgroundColor: primaryColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '20px',
              }}
            >
              <span style={{ fontSize: '40px' }}>溪溪成长影集</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <h1
                style={{
                  fontSize: '48px',
                  fontWeight: 'bold',
                  color: '#333',
                  margin: 0,
                  fontFamily: 'sans-serif',
                }}
              >
                {title}
              </h1>
              <p
                style={{
                  fontSize: '24px',
                  color: '#666',
                  margin: 0,
                  fontFamily: 'sans-serif',
                }}
              >
                {subtitle}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '30px',
              marginTop: '20px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ fontSize: '36px', fontWeight: 'bold', color: primaryColor }}>{count}</span>
              <span style={{ fontSize: '16px', color: '#999' }}>张照片</span>
            </div>
            <div style={{ width: '1px', height: '40px', backgroundColor: '#eee' }} />
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {renderAgeAge(Number(monthsStr) || 0)}
              <span style={{ fontSize: '16px', color: '#999' }}>可爱时光</span>
            </div>
          </div>
        </div>

        <p style={{ fontSize: '16px', color: '#999', marginTop: '30px', fontFamily: 'sans-serif' }}>
          记录成长的每一个瞬间       </p>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  )
}