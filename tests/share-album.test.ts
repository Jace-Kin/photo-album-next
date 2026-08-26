import { describe, it, expect } from 'vitest'
import {
  escapeHtml,
  groupPhotosByMonth,
  renderShareAlbumHtml,
  type AlbumItem,
} from '@/lib/export/share-album'

// 单文件 HTML 分享相册的纯逻辑契约测试

const item = (id: string, over: Partial<AlbumItem> = {}): AlbumItem => ({
  id,
  dataUri: 'data:image/webp;base64,' + id,
  description: '',
  dateLabel: '2026年8月1日',
  ...over,
})

describe('escapeHtml', () => {
  it('转义全部危险字符(描述来自用户输入)', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
    )
  })
})

describe('groupPhotosByMonth', () => {
  it('按月分组并生成中文标签', () => {
    const groups = groupPhotosByMonth([item('a'), item('b')], () => '2026-08')
    expect(groups).toHaveLength(1)
    expect(groups[0].label).toBe('2026年8月')
    expect(groups[0].items).toHaveLength(2)
  })

  it('跨月保持传入顺序分桶(调用方已按日期排序)', () => {
    const groups = groupPhotosByMonth(
      [item('a'), item('b'), item('c')],
      (it) => (it.id === 'c' ? '2026-07' : '2026-08'),
    )
    expect(groups.map((g) => g.key)).toEqual(['2026-08', '2026-07'])
    expect(groups[1].items[0].id).toBe('c')
  })
})

describe('renderShareAlbumHtml 结构契约', () => {
  const html = renderShareAlbumHtml(
    [
      { key: '2026-08', label: '2026年8月', items: [item('a', { description: '<script>alert(1)</script>', ratio: 1.4 })] },
      { key: '2026-07', label: '2026年7月', items: [item('b')] },
    ],
    { total: 2, generatedAt: new Date('2026-08-26') },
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
    expect(html).toContain('2026年8月')
    expect(html).toContain('class="topbar-title"')
    expect(html).toContain('id="welcome-text"') // 打字机欢迎语
    expect(html).toContain('hero-slide') // 轮播背景
  })

  it('瀑布流排版契约:data-ratio + masonry 容器 + 最短列脚本', () => {
    expect(html).toContain('data-ratio="1.4"')
    expect(html).toContain('class="masonry"')
    expect(html).not.toContain('.grid') // 不再是均匀网格
    // 布局脚本复刻站内算法:断点表/列数表/基准高度/最短列
    expect(html).toContain("COLS={xs:2,sm:2,md:3,lg:3,xl:4,'2xl':5,'3xl':6}")
    expect(html).toContain("BASE={xs:180,sm:200,md:240,lg:280,xl:300,'2xl':320,'3xl':350}")
    expect(html).toContain("f.style.left=(shortest*(colW+gap))+'px'")
  })

  it('卡片为纯图(描述/日期仅存于灯箱)', () => {
    expect(html).toContain('.masonry figcaption, .masonry time { display: none; }')
  })
})
