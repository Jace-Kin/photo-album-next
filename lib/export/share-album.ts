import sharp from 'sharp'
import { promises as fs } from 'fs'
import { existsSync } from 'fs'
import { spawn } from 'child_process'
import path from 'path'
import ffmpegPath from 'ffmpeg-static'
import { WELCOME_MESSAGE, SITE_TITLE } from '@/lib/constants'
import type { Photo } from '@/types'

// 单文件 HTML 分享相册生成器:
// 视觉与站内影集浏览页保持一致(欢迎横幅+打字机手写字体+全宽瀑布流+灯箱),
// 功能上仅保留只读浏览(无编辑/上传/删除/导出入口 —— "功能上的鉴权")。
// 全部照片内嵌为 1280px WebP data URI,内嵌站内两款手写字体(Bellamy-Stevenson 标题 /
// 站庆妙舞 zqmqw 欢迎语),内联 CSS/JS,file:// 双击即用。
// 体积参考:248 张约 35~45MB(含字体 base64 约 +6.6MB)。

export interface AlbumItem {
  id: string
  dataUri: string
  description: string
  dateLabel: string
  /** 复刻站内瀑布流的种子比例(与 PhotoTileGrid.getRandomHeightRatio 同算法) */
  ratio?: number
  /** 'image' 静态图;'video' 库内视频(posterDataUri 封面 + videoDataUri 完整视频) */
  kind?: 'image' | 'video'
  videoDataUri?: string
  posterDataUri?: string
  /** 重编码后的实况动效(720p H.264),仅 includeLive 时存在 */
  liveDataUri?: string
}

/** 轮播背景项(已内嵌) */
export interface HeroCarouselItem {
  dataUri: string
  kind: 'image' | 'video'
  posterDataUri?: string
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

/** HTML 转义(描述/文件名来自用户输入,必须转义防注入) */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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
 * 库内完整视频重编码:720p H.264 + AAC 音轨(保留声音),fMP4 管道输出。
 * 视频时长不定,CRF 26 平衡体积与画质。
 */
export async function transcodeVideoWithAudio(absPath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const ff = spawn(
      ffmpegPath as string,
      [
        '-y', '-i', absPath,
        '-vf', 'scale=-2:720',
        '-c:v', 'libx264', '-crf', '26', '-preset', 'veryfast',
        '-c:a', 'aac', '-b:a', '96k',
        '-movflags', 'frag_keyframe+empty_moov',
        '-f', 'mp4', 'pipe:1',
      ],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    const chunks: Buffer[] = []
    let stderr = ''
    ff.stdout.on('data', (c: Buffer) => chunks.push(c))
    ff.stderr.on('data', (c: Buffer) => { stderr += c.toString() })
    ff.on('error', reject)
    ff.on('close', (code) => {
      if (code === 0 && chunks.length > 0) resolve('data:video/mp4;base64,' + Buffer.concat(chunks).toString('base64'))
      else reject(new Error(`ffmpeg 视频转码失败 code=${code}: ${stderr.slice(-200)}`))
    })
  })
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

/** 灯箱日期与站内 PhotoModal 同款:zh-CN 数字格式(2026/7/26),手工拼接保证跨环境一致 */
function fmtDate(d: Date): string {
  if (isNaN(d.getTime())) return ''
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

// ── 站内手写字体内嵌 ──
// 标题 Bellamy-Stevenson(~116KB)、欢迎语 zqmqw(~4.9MB,文案用户可编辑故不做子集)。
// 读不到字体文件时跳过 @font-face,退化为系统 cursive,不阻塞导出。
const EXPORT_FONTS: Record<string, string> = {}
function fontDataUri(file: string, mime: string): string | null {
  if (file in EXPORT_FONTS) return EXPORT_FONTS[file]
  let uri: string | null = null
  try {
    const buf = require('fs').readFileSync(path.join(process.cwd(), 'public', 'fonts', file))
    uri = `data:${mime};base64,` + buf.toString('base64')
  } catch {
    uri = null
  }
  EXPORT_FONTS[file] = uri as string
  return uri
}

function figureHtml(item: AlbumItem, index: number): string {
  const isVideo = item.kind === 'video'
  const liveAttr = item.liveDataUri ? ` data-live="${item.liveDataUri}"` : ''
  const videoAttr = isVideo && item.videoDataUri ? ` data-video="${item.videoDataUri}"` : ''
  const kindAttr = ` data-kind="${isVideo ? 'video' : 'image'}"`
  // 描述/日期仅存于 data 属性供灯箱读取;悬停层与站内一致展示描述(空则默认文案)
  const desc = item.description || '宝宝成长记录'
  const date = item.dateLabel ? ` data-date="${escapeHtml(item.dateLabel)}"` : ' data-date=""'
  // 视频卡:封面图 + 中央播放按钮(复刻站内 SortablePhotoCard);封面缺失时用深色占位块
  const img = isVideo && item.posterDataUri
    ? `<img src="${item.posterDataUri}" alt="${escapeHtml(item.description || '视频')}" loading="lazy">`
    : isVideo
      ? `<div class="video-poster-fallback"></div>`
      : `<img src="${item.dataUri}" alt="${escapeHtml(item.description || '照片')}" loading="lazy">`
  const badge = item.liveDataUri
    ? `<span class="live-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" stroke-dasharray="1.5 2.5"/></svg>实况</span>`
    : ''
  const playBtn = isVideo
    ? `<span class="video-play"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></span>`
    : ''
  // data-ratio 供内联瀑布流脚本计算卡高;卡片与站内一致为纯图
  return `    <figure data-idx="${index}" data-ratio="${item.ratio ?? 1}"${kindAttr}${liveAttr}${videoAttr} data-desc="${escapeHtml(desc)}"${date} loading-lazy>
      ${badge}${playBtn}${img}
      <span class="hover-cap">${escapeHtml(desc)}</span>
    </figure>`
}

function renderLightboxJs(): string {
  return `
(function(){
  var figs = Array.prototype.slice.call(document.querySelectorAll('figure[data-idx]'));
  var box = document.getElementById('lightbox');
  var boxImg = document.getElementById('lb-img');
  var boxVid = document.getElementById('lb-video');   // 实况:静音循环
  var boxFull = document.getElementById('lb-full');   // 库内视频:带声音可拖动
  var boxCap = document.getElementById('lb-cap');
  var boxDate = document.getElementById('lb-date');
  var boxCount = document.getElementById('lb-count');
  var cur = 0;
  function stopMedia(){
    try { boxVid.pause(); } catch(e){}
    try { boxFull.pause(); } catch(e){}
    boxVid.removeAttribute('src'); boxVid.load();
    boxFull.removeAttribute('src'); boxFull.load();
    boxImg.style.display = 'none';
    boxVid.style.display = 'none';
    boxFull.style.display = 'none';
  }
  function show(i){
    cur = (i + figs.length) % figs.length;
    var f = figs[cur];
    var live = f.getAttribute('data-live');
    var full = f.getAttribute('data-video');
    if (live) {
      stopMedia();
      boxVid.style.display = 'block';
      boxVid.src = live;
      boxVid.play().catch(function(){});
    } else if (full) {
      stopMedia();
      boxFull.style.display = 'block';
      boxFull.src = full;
      boxFull.play().catch(function(){});
    } else {
      stopMedia();
      boxImg.style.display = 'block';
      boxImg.src = f.querySelector('img').src;
    }
    boxCap.textContent = f.getAttribute('data-desc') || '';
    boxDate.textContent = f.getAttribute('data-date') || '';
    boxCount.textContent = (cur + 1) + ' / ' + figs.length;
    box.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function hide(){
    box.classList.remove('open');
    document.body.style.overflow = '';
    stopMedia();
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

/**
 * 瀑布流布局脚本:逐项复刻站内 useResponsive/useMasonryConfig/useSpacing。
 * 断点按 min 判定(>=1536 3xl,>=1280 2xl,>=1024 xl,>=768 lg,>=640 md,>=414 sm,否则 xs);
 * 列数竖屏减 1;间距与容器留白用站内 SPACING_CONFIG 同表。
 */
function renderMasonryJs(): string {
  return `
(function(){
  var COLS={xs:2,sm:2,md:3,lg:3,xl:4,'2xl':5,'3xl':6};
  var GAP={xs:4,sm:6,md:8,lg:10,xl:12,'2xl':14,'3xl':16};
  var PAD={xs:12,sm:16,md:20,lg:24,xl:32,'2xl':40,'3xl':48};
  var BASE={xs:180,sm:200,md:240,lg:280,xl:300,'2xl':320,'3xl':350};
  function bpOf(w){ if(w>=1536)return'3xl'; if(w>=1280)return'2xl'; if(w>=1024)return'xl'; if(w>=768)return'lg'; if(w>=640)return'md'; if(w>=414)return'sm'; return'xs'; }
  function layout(){
    var w=document.documentElement.clientWidth;
    var bp=bpOf(w);
    var landscape=window.innerHeight<=window.innerWidth;
    var cols=COLS[bp]; if(!landscape) cols=Math.max(1,cols-1);
    var gap=GAP[bp];
    var base=BASE[bp];
    var main=document.querySelector('.feed-main');
    if(main) main.style.padding='0 '+PAD[bp]+'px 40px';
    var strip=document.querySelector('.hero-container');
    if(strip) strip.style.padding='0 '+PAD[bp]+'px';
    var bar=document.querySelector('.topbar-inner');
    if(bar) bar.style.padding='0 '+PAD[bp]+'px';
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

/** 打字机欢迎语脚本(80ms/字符,复刻 TypingAnimation 节奏;光标为 2px 灰条同站内) */
function renderTypingJs(): string {
  return `
(function(){
  var el = document.getElementById('welcome-text');
  if (!el) return;
  var text = el.getAttribute('data-text') || '';
  var i = 0;
  var cursor = document.createElement('span');
  cursor.className = 'type-cursor';
  el.appendChild(cursor);
  (function tick(){
    if (i <= text.length) {
      cursor.insertAdjacentText('beforebegin', text.charAt(i - 1) || '');
      i++;
      setTimeout(tick, 80);
    } else {
      cursor.style.display = 'none';
    }
  })();
})();
`.trim()
}

/** 轮播背景脚本:2 秒交叉淡切(1.5s 过渡),复刻 GalleryWelcomeBackground */
function renderHeroCarouselJs(): string {
  return `
(function(){
  var slides = document.querySelectorAll('.hero-slide');
  if (slides.length === 0) return;
  var cur = 0;
  setInterval(function(){
    slides[cur].classList.remove('on');
    cur = (cur + 1) % slides.length;
    slides[cur].classList.add('on');
  }, 2000);
})();
`.trim()
}

/** 渲染完整单文件 HTML。items 需已按拍摄日期降序(与站内默认排序一致)。 */
export function renderShareAlbumHtml(
  items: AlbumItem[],
  meta: { total: number; generatedAt: Date },
  opts: { welcomeMessage?: string; carousel?: HeroCarouselItem[] } = {},
): string {
  const carousel = opts.carousel ?? []

  const heroSlides = carousel.length > 0
    ? carousel.map((c, i) =>
        `        <div class="hero-slide${i === 0 ? ' on' : ''}"><img src="${c.dataUri}" alt=""></div>`,
      ).join('\n')
    : ''
  const heroFallback = carousel.length === 0
    ? '<div class="hero-slide on" style="background:linear-gradient(135deg,#f5d0cf,#e8b4b2)"></div>'
    : ''

  // data-idx 为全局下标:灯箱脚本按全文档 figure 顺序收集数组
  const figures = items.map((it, idx) => figureHtml(it, idx)).join('\n')

  // 欢迎语:隐藏全文占位(首帧即占定高度,复刻站内 useWelcomeTextHeight),打字机覆盖其上
  const welcomeText = escapeHtml(opts.welcomeMessage ?? WELCOME_MESSAGE)

  // 站内手写字体内嵌(读不到则退化为 cursive,不阻塞导出)
  const bellamy = fontDataUri('Bellamy-Stevenson-2.otf', 'font/otf')
  const zqmqw = fontDataUri('zqmqw.ttf', 'font/ttf')
  const fontFaces = [
    bellamy ? `  @font-face { font-family: 'Bellamy Stevenson'; src: url(${bellamy}) format('opentype'); font-display: swap; }` : '',
    zqmqw ? `  @font-face { font-family: 'ZQMQW'; src: url(${zqmqw}) format('truetype'); font-display: swap; }` : '',
  ].filter(Boolean).join('\n')

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>溪溪成长影集 · 分享相册</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
${fontFaces}
  body { font-family: system-ui, "Microsoft YaHei", sans-serif; background: #f0efeb; color: #1f2937; padding-bottom: 0; }
  /* 顶栏:复刻站内固定头部(手写体标题 + 照片数;操作按钮为管理功能,离线版不提供) */
  .topbar { position: sticky; top: 0; z-index: 50; background: rgba(255,255,255,.8); backdrop-filter: blur(12px); }
  .topbar-inner { display: flex; align-items: center; gap: 8px 16px; height: 64px; }
  .site-title { font-family: 'Bellamy Stevenson', cursive; font-weight: 400; font-size: 14px; color: #1f2937; cursor: default; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .site-count { font-size: 12px; color: #6b7280; white-space: nowrap; }
  .count-suffix { display: none; }
  .topbar-note { margin-left: auto; font-size: 12px; color: #9ca3af; white-space: nowrap; }
  /* 欢迎横幅:全宽白条 + 圆角轮播容器 + 打字机手写体,复刻 GalleryWelcomeBackground/TypingAnimation */
  .hero-strip { background: #fff; padding: 8px 0; }
  .hero-container { max-width: 1920px; margin: 0 auto; padding: 0 40px; }
  .hero-inner { position: relative; overflow: hidden; border-radius: 12px; min-height: 120px; }
  .hero-media { position: absolute; inset: 0; }
  .hero-slide { position: absolute; inset: 0; opacity: 0; transition: opacity 1.5s ease; }
  .hero-slide.on { opacity: 1; }
  .hero-slide img { width: 100%; height: 100%; object-fit: cover; }
  .hero-wash { position: absolute; inset: 0; background: rgba(255,255,255,.6); }
  .hero-text { position: relative; z-index: 10; }
  /* 隐藏全文占位:首帧即撑起容器高度,打字机绝对覆盖其上(与站内 invisible 占位同思路) */
  .hero-ghost { font-family: 'ZQMQW', cursive; font-size: min(1.5vw, 1.125rem); line-height: min(2.5vw, 1.75rem); color: transparent; white-space: pre-line; padding: 12px 18px; }
  .hero-typing { position: absolute; inset: 0; padding: 12px 18px; display: flex; align-items: center; justify-content: center; text-align: center; }
  #welcome-text { font-family: 'ZQMQW', cursive; font-size: min(1.5vw, 1.125rem); line-height: min(2.5vw, 1.75rem); color: #1f2937; white-space: pre-line; text-align: center; text-shadow: 0 1px 2px rgba(0,0,0,.05); }
  .type-cursor { display: inline-block; width: 2px; height: 14px; margin-left: 2px; background: rgba(156,163,175,.4); opacity: .7; animation: blink 1s step-end infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  /* 瀑布流:全宽布局(留白由脚本按断点设置),与站内 useMasonryConfig 同列数/间距/基准高度 */
  .feed-main { padding: 0 40px 40px; }
  .masonry { position: relative; width: 100%; }
  .masonry figure { position: absolute; margin: 0; background: #f3f4f6; border-radius: 8px; overflow: hidden; cursor: zoom-in; }
  .masonry figure img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .video-poster-fallback { width: 100%; height: 100%; background: linear-gradient(135deg, #4a3f3d, #2e2826); }
  figure { position: relative; }
  /* 视频中央播放按钮:复刻站内 SortablePhotoCard 的圆形半透明播放键 */
  .video-play { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); width: 48px; height: 48px; border-radius: 50%; background: rgba(0,0,0,.5); backdrop-filter: blur(4px); box-shadow: 0 4px 6px rgba(0,0,0,.2); display: flex; align-items: center; justify-content: center; z-index: 2; pointer-events: none; }
  .video-play svg { width: 24px; height: 24px; color: #fff; fill: #fff; margin-left: 4px; }
  /* 实况徽标:右上角,复刻站内(黑底半透明圆角 + 光圈图标) */
  .live-badge { position: absolute; top: 8px; right: 8px; z-index: 2; display: inline-flex; align-items: center; gap: 4px; background: rgba(0,0,0,.45); backdrop-filter: blur(4px); color: #fff; font-size: 10px; font-weight: 500; line-height: 1; padding: 4px 8px; border-radius: 999px; pointer-events: none; }
  .live-badge svg { width: 12px; height: 12px; }
  /* 悬停显示描述:复刻站内底部渐变浮层(仅指针设备) */
  .hover-cap { display: none; }
  @media (hover: hover) {
    figure::after { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0,0,0,.5), transparent); opacity: 0; transition: opacity .2s; pointer-events: none; }
    figure:hover::after { opacity: 1; }
    figure:hover .hover-cap { display: block; position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; padding: 8px 16px; color: #fff; font-size: 14px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  }
  footer { text-align: center; margin-top: 48px; padding-bottom: 24px; font-size: 12px; color: #c4bab6; }
  /* 灯箱:复刻站内 PhotoModal(黑 80% 蒙层 + 描述/日期/计数居中) */
  #lightbox { position: fixed; inset: 0; background: rgba(0,0,0,.8); display: none; z-index: 99; align-items: center; justify-content: center; flex-direction: column; }
  #lightbox.open { display: flex; }
  #lb-img { max-width: 90vw; max-height: 82vh; object-fit: contain; border-radius: 6px; }
  #lb-video { display: none; max-width: 90vw; max-height: 82vh; border-radius: 6px; }
  #lb-full { display: none; max-width: 90vw; max-height: 82vh; border-radius: 6px; }
  #lb-cap { color: #fff; margin-top: 10px; font-size: 14px; font-weight: 500; max-width: 90vw; text-align: center; line-height: 1.5; }
  #lb-date { color: rgba(255,255,255,.7); margin-top: 4px; font-size: 12px; text-align: center; }
  #lb-count { color: rgba(255,255,255,.7); margin-top: 6px; font-size: 12px; text-align: center; }
  #lightbox button { position: fixed; top: 50%; transform: translateY(-50%); width: 44px; height: 44px; border: none; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-size: 20px; cursor: pointer; }
  #lightbox button:hover { background: rgba(255,255,255,.25); }
  #lb-prev { left: 12px; } #lb-next { right: 12px; }
  #lb-close { position: fixed; top: 14px; right: 14px; transform: none; width: 40px; height: 40px; }
  @media (min-width: 640px) {
    .topbar-inner { height: 72px; }
    .site-title { font-size: 16px; }
    .site-count { font-size: 14px; }
    .count-suffix { display: inline; }
    .video-play { width: 56px; height: 56px; }
    .video-play svg { width: 28px; height: 28px; }
    .live-badge { font-size: 12px; padding: 5px 10px; }
  }
  @media (min-width: 768px) { .site-title { font-size: 18px; } }
  @media (min-width: 1024px) { .site-title { font-size: 20px; } }
  @media (min-width: 1280px) { .site-title { font-size: 24px; } }
</style>
</head>
<body>
<nav class="topbar">
  <div class="topbar-inner">
    <h1 class="site-title">${escapeHtml(SITE_TITLE)}</h1>
    <span class="site-count">${meta.total}<span class="count-suffix">张照片</span></span>
    <span class="topbar-note">离线分享版</span>
  </div>
</nav>

<section class="hero-strip">
  <div class="hero-container">
    <div class="hero-inner">
      <div class="hero-media">
        ${heroSlides}
        ${heroFallback}
        <div class="hero-wash"></div>
      </div>
      <div class="hero-text">
        <div class="hero-ghost" aria-hidden="true">${welcomeText}</div>
        <div class="hero-typing"><span id="welcome-text" data-text="${welcomeText}"></span></div>
      </div>
    </div>
  </div>
</section>

<main class="feed-main">
  <div class="masonry">
${figures}
  </div>
</main>
<footer>由 溪溪成长影集 导出 · 本文件离线可用,双击即可浏览</footer>

<div id="lightbox">
  <button id="lb-close" aria-label="关闭">✕</button>
  <button id="lb-prev" aria-label="上一张">‹</button>
  <img id="lb-img" alt="">
  <video id="lb-video" muted loop playsinline></video>
  <video id="lb-full" controls playsinline></video>
  <div id="lb-cap"></div>
  <div id="lb-date"></div>
  <div id="lb-count"></div>
  <button id="lb-next" aria-label="下一张">›</button>
</div>

<script>
${renderLightboxJs()}
${renderMasonryJs()}
${renderTypingJs()}
${renderHeroCarouselJs()}
</script>
</body>
</html>`
}

/**
 * 生成完整分享相册 HTML。
 * photos 为最终导出清单(已按拍摄日期排序的筛选结果);静态图入瀑布流,
 * 视频重编码 720p 后自包含入册(封面卡 + 灯箱带声音播放)。
 * opts.includeLive:为实况照片重编码并内嵌动效视频(每个约 +400KB,耗时略增)。
 * opts.welcomeMessage / opts.carousel:复刻影集页顶部(打字机欢迎语 + 背景轮播)。
 * absPathOf: web path(/photos/x.jpg) -> 磁盘绝对路径,由调用方注入便于测试。
 */
export async function generateShareAlbum(
  photos: Photo[],
  absPathOf: (webPath: string) => string,
  opts: {
    includeLive?: boolean
    welcomeMessage?: string
    carousel?: Array<{ src: string; type: 'image' | 'video'; poster?: string }>
  } = {},
): Promise<{ html: string; skipped: number }> {
  // 视频不再排除:重编码后自包含
  const skipped = 0

  // 先按拍摄日期排序(exifDate 优先),再并行压图
  const sorted = [...photos].sort((a, b) => {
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
  // 视频转码内存峰值高(产物 chunks+base64 常驻),跨 worker 串行执行,
  // 避免 4 个长视频并发把 RSS 推上数 GB(会审 P2-10)
  let videoLock: Promise<void> = Promise.resolve()
  const withVideoLock = <T,>(fn: () => Promise<T>): Promise<T> => {
    const run = videoLock.then(fn, fn)
    videoLock = run.then(() => undefined, () => undefined)
    return run
  }
  async function worker() {
    while (cursor < sorted.length) {
      const seq = cursor++
      const p = sorted[seq]
      try {
        const abs = absPathOf(p.path)
        await fs.access(abs)
        const d = new Date(p.exifDate || p.date)
        const isVideo = p.type === 'video'
        let dataUri = ''
        let videoDataUri: string | undefined
        let posterDataUri: string | undefined
        if (isVideo) {
          // 视频:封面(优先已有缩略图)+ 完整视频(720p 带声音,串行转码)
          videoDataUri = await withVideoLock(() => transcodeVideoWithAudio(abs))
          if (p.thumbnailPath) {
            try { posterDataUri = await buildPhotoDataUri(absPathOf(p.thumbnailPath)) } catch { /* 封面失败不阻塞 */ }
          }
          dataUri = posterDataUri ?? ''
        } else {
          dataUri = await buildPhotoDataUri(abs)
        }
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
          dateLabel: fmtDate(d),
          date: isNaN(d.getTime()) ? new Date(0) : d,
          __seq: seq,
          ...(isVideo ? { kind: 'video' as const } : { kind: 'image' as const }),
          ...(videoDataUri ? { videoDataUri } : {}),
          ...(posterDataUri ? { posterDataUri } : {}),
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

  if (failed > 0) console.warn(`[share-album] 共跳过 ${failed} 张无法读取的照片`)

  // 轮播背景:内嵌为 1280 WebP(视频项用封面帧,背景有白色蒙层,画质要求可放宽)
  const heroCarousel: HeroCarouselItem[] = []
  for (const c of opts.carousel ?? []) {
    try {
      const abs = absPathOf(c.src)
      if (c.type === 'video') {
        const poster = c.poster ? absPathOf(c.poster) : null
        if (poster && existsSync(poster)) {
          heroCarousel.push({ dataUri: await buildPhotoDataUri(poster), kind: 'video' })
        }
      } else {
        heroCarousel.push({ dataUri: await buildPhotoDataUri(abs), kind: 'image' })
      }
    } catch (error) {
      console.warn(`[share-album] 轮播项跳过:`, (error as Error).message)
    }
  }

  return {
    html: renderShareAlbumHtml(
      items,
      { total: items.length, generatedAt: new Date() },
      {
        welcomeMessage: opts.welcomeMessage?.trim() || WELCOME_MESSAGE,
        carousel: heroCarousel,
      },
    ),
    skipped,
  }
}
