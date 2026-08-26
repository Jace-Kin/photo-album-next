import sharp from 'sharp'
import { promises as fs } from 'fs'
import { spawn } from 'child_process'
import path from 'path'
import ffmpegPath from 'ffmpeg-static'
import type { Photo } from '@/types'

// 单文件 HTML 分享相册生成器(方案 A 落地):
// 全部照片内嵌为 1280px WebP data URI,按月分组时间线,描述文字随图,
// 内联 CSS/JS 灯箱(无外部资源,file:// 双击即用)。
// 体积参考:248 张约 35~45MB;视频与实况动效不内嵌(v1 只收静态图)。

export interface AlbumItem {
  id: string
  dataUri: string
  description: string
  dateLabel: string
  /** 复刻站内瀑布流的种子比例(与 PhotoTileGrid.getRandomHeightRatio 同算法) */
  ratio?: number
  /** 重编码后的实况动效(720p H.264),仅 includeLive 时存在 */
  liveDataUri?: string
}

// ── 站内瀑布流排版参数(与 components/gallery/PhotoTileGrid.tsx 保持一致)──
export const MIN_HEIGHT_RATIO = 0.5
export const MAX_HEIGHT_RATIO = 2.0
/** 各断点卡片基准高度 */
export const CARD_BASE_HEIGHT: Record<string, number> = {
  xs: 180, sm: 200, md: 240, lg: 280, xl: 300, '2xl': 320, '3xl': 350,
}

export function seededRandom(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (Math.imul(31, hash) + seed.charCodeAt(i)) | 0
  }
  return ((Math.abs(hash) + 1) % 1000) / 1000
}

/** 与 PhotoTileGrid.getRandomHeightRatio 同算法:id 种子 + 索引正弦,取值 [0.5, 2.0] */
export function getRandomHeightRatio(photoId: string, index: number): number {
  const idRandom = seededRandom(photoId)
  const indexRandom = Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1
  const combined = (idRandom + indexRandom) / 2
  return MIN_HEIGHT_RATIO + combined * (MAX_HEIGHT_RATIO - MIN_HEIGHT_RATIO)
}

export interface MonthGroup {
  key: string // '2026-08'
  label: string // '2026年8月'
  items: AlbumItem[]
}

/** HTML 转义(描述/文件名来自用户输入,必须转义防注入) */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 按年月分组(组内保持传入顺序,调用方负责已按拍摄日期排序) */
export function groupPhotosByMonth(items: AlbumItem[], monthKeyOf: (item: AlbumItem) => string): MonthGroup[] {
  const groups = new Map<string, MonthGroup>()
  for (const item of items) {
    const key = monthKeyOf(item)
    let g = groups.get(key)
    if (!g) {
      const [y, m] = key.split('-')
      g = { key, label: `${y}年${Number(m)}月`, items: [] }
      groups.set(key, g)
    }
    g.items.push(item)
  }
  return Array.from(groups.values())
}

/** 原图压成分享规格 data URI:1280px WebP q75 */
export async function buildPhotoDataUri(absPath: string): Promise<string> {
  const buf = await sharp(absPath)
    .rotate() // 按 EXIF 摆正方向
    .resize(1280, null, { withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer()
  return 'data:image/webp;base64,' + buf.toString('base64')
}

/**
 * 实况片段重编码为分享规格 data URI:缩到 720p、H.264 CRF28 去音轨。
 * iPhone 原始片段(HEVC 19Mbps)约 4~7MB,重编码后 ~400KB。输出走管道不落盘。
 */
export async function transcodeLiveClip(absPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const ff = spawn(
      ffmpegPath as string,
      // 管道输出不可寻址,mp4 需 fragmented 模式(fMP4,浏览器 <video> 可播)
      ['-y', '-i', absPath, '-vf', 'scale=-2:720', '-c:v', 'libx264', '-crf', '28', '-preset', 'veryfast', '-an', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    const chunks: Buffer[] = []
    let stderr = ''
    ff.stdout.on('data', (c: Buffer) => chunks.push(c))
    ff.stderr.on('data', (c: Buffer) => { stderr += c.toString() })
    ff.on('error', reject)
    ff.on('close', (code) => {
      if (code === 0 && chunks.length > 0) resolve('data:video/mp4;base64,' + Buffer.concat(chunks).toString('base64'))
      else reject(new Error(`ffmpeg 转码失败 code=${code}: ${stderr.slice(-200)}`))
    })
  })
}

const fmtDate = (d: Date) =>
  `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`

function figureHtml(item: AlbumItem, index: number): string {
  const caption = item.description ? `<figcaption>${escapeHtml(item.description)}</figcaption>` : '<figcaption class="muted"></figcaption>'
  const date = item.dateLabel ? `<time>${escapeHtml(item.dateLabel)}</time>` : ''
  const liveAttr = item.liveDataUri ? ` data-live="${item.liveDataUri}"` : ''
  const badge = item.liveDataUri ? '<span class="live-badge">实况</span>' : ''
  // data-ratio 供内联瀑布流脚本计算卡高;描述/日期仅存于灯箱,卡片与站内一致为纯图
  return `    <figure data-idx="${index}" data-ratio="${item.ratio ?? 1}"${liveAttr} loading-lazy>
      ${badge}<img src="${item.dataUri}" alt="${escapeHtml(item.description || '照片')}" loading="lazy">
      ${caption}${date}
    </figure>`
}

function renderLightboxJs(): string {
  return `
(function(){
  var figs = Array.prototype.slice.call(document.querySelectorAll('figure[data-idx]'));
  var box = document.getElementById('lightbox');
  var boxImg = document.getElementById('lb-img');
  var boxVid = document.getElementById('lb-video');
  var boxCap = document.getElementById('lb-cap');
  var cur = 0;
  function show(i){
    cur = (i + figs.length) % figs.length;
    var f = figs[cur];
    var live = f.getAttribute('data-live');
    if (live) {
      boxImg.style.display = 'none';
      boxVid.style.display = 'block';
      boxVid.src = live;
      boxVid.play().catch(function(){});
    } else {
      try { boxVid.pause(); } catch(e){}
      boxVid.removeAttribute('src'); boxVid.load();
      boxVid.style.display = 'none';
      boxImg.style.display = 'block';
      boxImg.src = f.querySelector('img').src;
    }
    var cap = f.querySelector('figcaption');
    var time = f.querySelector('time');
    boxCap.textContent = (cap && cap.textContent ? cap.textContent : '') + (time && time.textContent ? '　' + time.textContent : '');
    box.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function hide(){
    box.classList.remove('open');
    document.body.style.overflow = '';
    try { boxVid.pause(); } catch(e){}
  }
  figs.forEach(function(f){ f.addEventListener('click', function(){ show(Number(f.dataset.idx)); }); });
  document.getElementById('lb-close').addEventListener('click', hide);
  document.getElementById('lb-prev').addEventListener('click', function(e){ e.stopPropagation(); show(cur - 1); });
  document.getElementById('lb-next').addEventListener('click', function(e){ e.stopPropagation(); show(cur + 1); });
  box.addEventListener('click', function(e){ if (e.target === box) hide(); });
  document.addEventListener('keydown', function(e){
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') hide();
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'ArrowRight') show(cur + 1);
  });
  var tx = null;
  box.addEventListener('touchstart', function(e){ if (e.touches.length === 1) tx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function(e){
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) show(dx < 0 ? cur + 1 : cur - 1);
  }, { passive: true });
})();
`.trim()
}

/** 瀑布流布局脚本:复刻站内 PhotoTileGrid 的最短列放置 + 响应式断点。 */
function renderMasonryJs(): string {
  return `
(function(){
  // 断点与 lib/hooks/useBreakpoint.ts 一致
  var BP=[[413,'xs'],[639,'sm'],[767,'md'],[1023,'lg'],[1279,'xl'],[1535,'2xl'],[1e9,'3xl']];
  // 列数/基准高度与 useMasonryConfig/CARD_BASE_HEIGHT 一致
  var COLS={xs:2,sm:2,md:3,lg:3,xl:4,'2xl':5,'3xl':6};
  var BASE={xs:180,sm:200,md:240,lg:280,xl:300,'2xl':320,'3xl':350};
  function layout(){
    var w=document.documentElement.clientWidth;
    var bp='3xl';
    for(var i=0;i<BP.length;i++){ if(w<=BP[i][0]){ bp=BP[i][1]; break; } }
    var landscape=window.innerHeight<=window.innerWidth;
    var cols=COLS[bp]; if(!landscape) cols=Math.max(1,cols-1);
    var gap=bp==='xs'?4:(bp==='sm'?6:8);
    var base=BASE[bp];
    Array.prototype.forEach.call(document.querySelectorAll('.masonry'),function(box){
      var figs=box.querySelectorAll('figure');
      var colH=[]; for(var c=0;c<cols;c++)colH.push(0);
      var W=box.clientWidth;
      var colW=(W-(cols-1)*gap)/cols;
      for(var j=0;j<figs.length;j++){
        var f=figs[j];
        var ratio=parseFloat(f.getAttribute('data-ratio'))||1;
        var h=Math.round(base/ratio);
        var shortest=0;
        for(var c2=1;c2<cols;c2++){ if(colH[c2]<colH[shortest])shortest=c2; }
        f.style.width=colW+'px'; f.style.height=h+'px';
        f.style.left=(shortest*(colW+gap))+'px'; f.style.top=colH[shortest]+'px';
        colH[shortest]+=h+gap;
      }
      box.style.height=Math.max.apply(null,colH)+'px';
    });
  }
  window.addEventListener('resize',layout);
  window.addEventListener('load',layout);
  layout();
})();
`.trim()
}

/** 渲染完整单文件 HTML。groups 需已按时间排序。 */
export function renderShareAlbumHtml(groups: MonthGroup[], meta: { total: number; generatedAt: Date }): string {
  const firstDate = groups[0]?.items[0]?.dateLabel ?? ''
  const lastGroup = groups[groups.length - 1]
  const lastDate = lastGroup?.items[lastGroup.items.length - 1]?.dateLabel ?? ''

  const sections = groups.map((g) => {
    const figures = g.items.map((it, i) => figureHtml(it, i)).join('\n')
    return `  <section>
    <h2>${escapeHtml(g.label)} <span class="count">${g.items.length} 张</span></h2>
    <div class="masonry">
${figures}
    </div>
  </section>`
  }).join('\n')

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>溪溪成长影集 · 分享相册</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: system-ui, "Microsoft YaHei", sans-serif; background: #faf7f5; color: #3a3335; padding-bottom: 60px; }
  header { text-align: center; padding: 48px 16px 28px; background: linear-gradient(160deg, #fdf1f0, #faf7f5); }
  header h1 { font-size: 26px; letter-spacing: 2px; color: #a84b47; }
  header p { margin-top: 10px; font-size: 13px; color: #9b8f92; }
  main { max-width: 960px; margin: 0 auto; padding: 0 14px; }
  section h2 { font-size: 18px; margin: 34px 4px 12px; color: #7c5553; border-left: 4px solid #e8b4b2; padding-left: 10px; }
  section h2 .count { font-size: 12px; color: #b9ada0; font-weight: normal; margin-left: 6px; }
  /* 瀑布流:与站内影集浏览页同款(最短列放置,JS 按断点计算列数与卡高) */
  .masonry { position: relative; width: 100%; }
  .masonry figure { position: absolute; margin: 0; background: #f3f4f6; border-radius: 8px; overflow: hidden; cursor: zoom-in; box-shadow: 0 1px 4px rgba(90,60,55,.08); }
  .masonry figure img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .masonry figcaption, .masonry time { display: none; } /* 卡片纯图,描述在灯箱中展示 */
  figure figcaption { font-size: 13px; line-height: 1.5; padding: 8px 10px 2px; word-break: break-all; }
  figure figcaption.muted { padding-top: 0; }
  figure time { display: block; font-size: 11px; color: #b9ada0; padding: 2px 10px 8px; }
  footer { text-align: center; margin-top: 48px; font-size: 12px; color: #c4bab6; }
  /* 灯箱 */
  #lightbox { position: fixed; inset: 0; background: rgba(20,15,15,.94); display: none; z-index: 99; align-items: center; justify-content: center; flex-direction: column; }
  #lightbox.open { display: flex; }
  #lb-img { max-width: 96vw; max-height: 82vh; object-fit: contain; border-radius: 6px; }
  #lb-video { display: none; max-width: 96vw; max-height: 82vh; border-radius: 6px; }
  .live-badge { position: absolute; top: 8px; left: 8px; background: rgba(0,0,0,.45); color: #fff; font-size: 10px; padding: 2px 7px; border-radius: 999px; }
  figure { position: relative; }
  #lb-cap { color: #eee; margin-top: 12px; font-size: 14px; max-width: 90vw; text-align: center; line-height: 1.5; }
  #lightbox button { position: fixed; top: 50%; transform: translateY(-50%); width: 44px; height: 44px; border: none; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-size: 20px; cursor: pointer; }
  #lightbox button:hover { background: rgba(255,255,255,.25); }
  #lb-prev { left: 12px; } #lb-next { right: 12px; }
  #lb-close { position: fixed; top: 14px; right: 14px; transform: none; width: 40px; height: 40px; }
</style>
</head>
<body>
<header>
  <h1>溪溪成长影集</h1>
  <p>${escapeHtml(firstDate)} — ${escapeHtml(lastDate)} · 共 ${meta.total} 个瞬间 · 生成于 ${escapeHtml(fmtDate(meta.generatedAt))}</p>
</header>
<main>
${sections}
</main>
<footer>由 溪溪成长影集 导出 · 本文件离线可用,双击即可浏览</footer>

<div id="lightbox">
  <button id="lb-close" aria-label="关闭">✕</button>
  <button id="lb-prev" aria-label="上一张">‹</button>
  <img id="lb-img" alt="">
  <video id="lb-video" muted loop playsinline></video>
  <div id="lb-cap"></div>
  <button id="lb-next" aria-label="下一张">›</button>
</div>

<script>
${renderLightboxJs()}
${renderMasonryJs()}
</script>
</body>
</html>`
}

/**
 * 生成完整分享相册 HTML。
 * photos 需为最终导出清单(已按拍摄日期排序的筛选结果);仅处理静态图。
 * opts.includeLive:为实况照片重编码并内嵌动效视频(每个约 +400KB,耗时略增)。
 * absPathOf: web path(/photos/x.jpg) -> 磁盘绝对路径,由调用方注入便于测试。
 */
export async function generateShareAlbum(
  photos: Photo[],
  absPathOf: (webPath: string) => string,
  opts: { includeLive?: boolean } = {},
): Promise<{ html: string; skipped: number }> {
  const images = photos.filter((p) => p.type !== 'video')
  const skipped = photos.length - images.length

  // 先按拍摄日期排序(exifDate 优先),再并行压图
  const sorted = [...images].sort((a, b) => {
    const da = new Date(a.exifDate || a.date).getTime()
    const dbt = new Date(b.exifDate || b.date).getTime()
    if (dbt !== da) return dbt - da
    return a.order - b.order
  })

  const items: ((AlbumItem & { date: Date }) & { __seq: number })[] = []
  let failed = 0
  // 并行压图:sharp 走 libuv 线程池(默认 4),串行 248 张需 ~5 分钟,4 并发约 1~2 分钟
  const CONCURRENCY = 4
  let cursor = 0
  async function worker() {
    while (cursor < sorted.length) {
      const seq = cursor++
      const p = sorted[seq]
      try {
        const abs = absPathOf(p.path)
        await fs.access(abs)
        const dataUri = await buildPhotoDataUri(abs)
        const d = new Date(p.exifDate || p.date)
        let liveDataUri: string | undefined
        if (opts.includeLive && p.livePhotoVideoPath) {
          try {
            liveDataUri = await transcodeLiveClip(absPathOf(p.livePhotoVideoPath))
          } catch (error) {
            // 单个片段转码失败只损失该张实况,不阻塞
            console.warn(`[share-album] 实况转码失败 ${p.filename}:`, (error as Error).message)
          }
        }
        items.push({
          id: p.id,
          dataUri,
          description: p.description?.trim() || '',
          dateLabel: isNaN(d.getTime()) ? '' : fmtDate(d),
          date: isNaN(d.getTime()) ? new Date(0) : d,
          __seq: seq,
          ...(liveDataUri ? { liveDataUri } : {}),
        })
      } catch (error) {
        // 单张失败(文件缺失/损坏)跳过,不阻塞整册
        failed++
        console.warn(`[share-album] 跳过 ${p.filename}:`, (error as Error).message)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, sorted.length) }, worker))
  // 并行完成顺序不定,按原排序索引回排,保证时间线有序
  items.sort((a, b) => a.__seq - b.__seq)
  // 复刻站内瀑布流:按全局序号生成种子比例(与浏览页同形状)
  items.forEach((it, idx) => { it.ratio = getRandomHeightRatio(it.id, idx) })

  // 按拍摄年月分组(items 已按日期降序,组序即时间倒序)
  const groupsMap = new Map<string, MonthGroup>()
  for (const it of items) {
    const key = `${it.date.getFullYear()}-${String(it.date.getMonth() + 1).padStart(2, '0')}`
    let g = groupsMap.get(key)
    if (!g) {
      g = { key, label: `${it.date.getFullYear()}年${it.date.getMonth() + 1}月`, items: [] }
      groupsMap.set(key, g)
    }
    g.items.push(it)
  }
  const groups = Array.from(groupsMap.values())

  if (failed > 0) console.warn(`[share-album] 共跳过 ${failed} 张无法读取的照片`)
  return { html: renderShareAlbumHtml(groups, { total: items.length, generatedAt: new Date() }), skipped }
}
