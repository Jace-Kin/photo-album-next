import { describe, it, expect } from 'vitest'
import {
  escapeHtml,
  renderShareAlbumHtml,
  type AlbumItem,
} from '@/lib/export/share-album'

// 单文件 HTML 分享相册的纯逻辑契约测试

const item = (id: string, over: Partial<AlbumItem> = {}): AlbumItem => ({
  id,
  dataUri: 'data:image/webp;base64,' + id,
  description: '',
  dateLabel: '2026/8/1',
  ...over,
})

describe('escapeHtml', () => {
  it('转义全部危险字符(描述来自用户输入)', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
    )
  })
})

describe('renderShareAlbumHtml 结构契约', () => {
  const html = renderShareAlbumHtml(
    [item('a', { description: '<script>alert(1)</script>', ratio: 1.4, dateLabel: '2026/8/1' }), item('b')],
    { total: 2, growthMonths: 13, generatedAt: new Date('2026-08-26') },
  )

  it('是完整 HTML 文档且无外部资源引用', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).toContain('</html>')
    // 离线可用:不允许 http(s) 外链资源
    expect(html).not.toMatch(/src=["']https?:\/\//)
    expect(html).not.toMatch(/href=["']https?:\/\//)
  })

  it('用户描述被转义(防注入)', () => {
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('包含照片数据、顶栏与欢迎语打字机', () => {
    expect(html).toContain('data:image/webp;base64,a')
    expect(html).toContain('class="site-title"')
    expect(html).toContain('id="welcome-text"') // 打字机欢迎语
    expect(html).toContain('hero-slide') // 轮播背景
  })

  it('瀑布流排版契约:data-ratio + masonry 容器 + 最短列脚本', () => {
    expect(html).toContain('data-ratio="1.4"')
    expect(html).toContain('class="masonry"')
    expect(html).not.toContain('.grid') // 不再是均匀网格
    // 布局脚本复刻站内算法:断点表/列数表/间距表/基准高度/最短列
    expect(html).toContain("COLS={xs:2,sm:2,md:3,lg:3,xl:4,'2xl':5,'3xl':6}")
    expect(html).toContain("GAP={xs:4,sm:6,md:8,lg:10,xl:12,'2xl':14,'3xl':16}")
    expect(html).toContain("BASE={xs:180,sm:200,md:240,lg:280,xl:300,'2xl':320,'3xl':350}")
    expect(html).toContain("f.style.left=(shortest*(colW+gap))+'px'")
  })

  it('卡片为纯图(描述/日期存于 data 属性供灯箱展示)', () => {
    expect(html).toContain('data-desc="宝宝成长记录"')
    expect(html).toContain('data-date="2026/8/1"')
  })

  it('灯箱复刻站内 PhotoModal:描述/日期/计数', () => {
    expect(html).toContain('id="lb-cap"')
    expect(html).toContain('id="lb-date"')
    expect(html).toContain('id="lb-count"')
  })

  it('内嵌站内手写字体(Bellamy-Stevenson 标题 + zqmqw 欢迎语)', () => {
    expect(html).toContain("@font-face { font-family: 'Bellamy Stevenson'")
    expect(html).toContain("@font-face { font-family: 'ZQMQW'")
  })

  it('包含首页:全屏轮播 + 反色大标题 + 统计 + 开启时光之旅', () => {
    expect(html).toContain('id="home"')
    expect(html).toContain("XI XI'S GROWTH JOURNEY")
    expect(html).toContain('mix-blend-mode: difference')
    expect(html).toContain('home-slide') // 首页轮播背景
    expect(html).toContain('id="enter-btn"')
    expect(html).toContain('开启时光之旅')
    expect(html).toContain('珍贵瞬间')
    expect(html).toContain('可爱时光')
    expect(html).toContain('<span class="stat-unit">岁</span>') // 13 个月 = 1 岁 1 个月
  })

  it('首页进入前锁定浏览区(home-open),打字机延后启动', () => {
    expect(html).toContain('body class="home-open"')
    expect(html).toContain('body.home-open #album-root')
    expect(html).toContain('window.__startTyping')
  })
})
