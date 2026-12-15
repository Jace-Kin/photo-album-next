'use client'

import { useState } from 'react'
import { X, Download, Film, Image, FileText, BookOpen, DatabaseBackup, Loader, LayoutGrid, CheckSquare } from 'lucide-react'
import type { Photo } from '@/types'
import VideoPhotoPicker from './VideoPhotoPicker'
import { SLIDESHOW, resolvePerPhoto, estimateDurationSec } from '@/lib/export/slideshow-config'

interface ExportPanelProps {
  photos: Photo[]
  onClose: () => void
}

export default function ExportPanel({ photos, onClose }: ExportPanelProps) {
  const [exportType, setExportType] = useState<'video' | 'html' | 'book' | 'json' | 'backup'>('html')
  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [includeLive, setIncludeLive] = useState(false)
  // 视频导出两段式:choose=选择来源模式;picker=手动挑选;null=未进入视频流程
  const [videoStep, setVideoStep] = useState<null | 'choose' | 'picker'>(null)
  // 导出完成后的如实提示(如"有 3 张没能导出"):不弹窗打断,留在面板里
  const [notice, setNotice] = useState<{ tone: 'warn' | 'info'; text: string } | null>(null)

  // 切换导出类型时重置视频流程与上一条提示;选中"幻灯片视频"即直接进入来源选择,省一次点击
  const switchType = (t: 'video' | 'html' | 'book' | 'json' | 'backup') => {
    setExportType(t)
    setVideoStep(t === 'video' ? 'choose' : null)
    setNotice(null)
  }

  /** 把服务端如实上报的丢件/缺文件/截断汇总成一句话给用户看 */
  const reportLoss = (opts: { skipped?: number; truncated?: number; missing?: number; extra?: string }) => {
    const parts: string[] = []
    if (opts.skipped) parts.push(`${opts.skipped} 张没能导出(文件缺失或转码失败)`)
    if (opts.truncated) parts.push(`超出单次上限,省略了 ${opts.truncated} 张`)
    if (opts.missing) parts.push(`备份包中有 ${opts.missing} 个文件在导出前就已从磁盘丢失`)
    if (opts.extra) parts.push(opts.extra)
    if (parts.length === 0) return
    setNotice({ tone: 'warn', text: parts.join(';') + '。' })
  }

  const videoImageIds = photos.filter((p) => p.type !== 'video').map((p) => p.id)

  /** 启动幻灯片编码任务并轮询下载。ids:入册照片(非视频)。 */
  const runVideoExport = async (ids: string[]) => {
    const start = await fetch('/api/export/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    })
    if (!start.ok) {
      const err = await start.json().catch(() => ({}))
      throw new Error(err.error || `服务器错误(${start.status})`)
    }
    const { jobId, omitted, estimatedSec } = await start.json()
    if (omitted > 0) {
      console.warn(`[export] 照片超出 ${SLIDESHOW.MAX_PHOTOS} 张上限,已省略 ${omitted} 张;片长约 ${Math.round(estimatedSec / 60)} 分钟`)
    }
    const poll = async (): Promise<Blob> => {
      for (;;) {
        await new Promise(r => setTimeout(r, 2000))
        const res = await fetch(`/api/export/video?job=${jobId}`)
        const state = await res.json()
        if (!state.success) throw new Error(state.error || '任务查询失败')
        setProgress(Math.max(5, state.progress))
        if (state.status === 'done') {
          const file = await fetch(`/api/export/video?job=${jobId}&download=1`)
          if (!file.ok) throw new Error('成品下载失败')
          return file.blob()
        }
        if (state.status === 'error') throw new Error(state.error || '编码失败')
      }
    }
    const blob = await poll()
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `溪溪幻灯片-${stamp}.mp4`
    a.click()
    URL.revokeObjectURL(url)
    setProgress(100)
  }

  const handleExport = async (overrideVideoIds?: string[]) => {
    setIsExporting(true)
    setProgress(0)

    try {
      if (exportType === 'json') {
        const data = photos.map(p => ({
          filename: p.filename,
          date: p.date,
          exifDate: p.exifDate,
          description: p.description,
          tags: p.tags?.map(t => t.name),
        }))

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `photo-album-${new Date().toISOString().split('T')[0]}.json`
        a.click()
        URL.revokeObjectURL(url)

        setProgress(100)
      } else if (exportType === 'html') {
        // 单文件 HTML 分享相册:当前筛选结果全部自包含(照片 WebP + 视频 720p),
        // 含欢迎语横幅/轮播背景/实况(可选),服务端生成约 1~3 分钟
        const res = await fetch('/api/export/album', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: photos.map(p => p.id), includeLive }),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || `服务器错误(${res.status})`)
        }
        // 模拟进度推进(实际耗时在服务端压图,无法精确跟踪)
        const timer = setInterval(() => setProgress(p => Math.min(p + 4, 95)), 1200)
        // 先读丢件头再取 body:服务端把"没能入册的张数"如实报在这里,
        // 不读就等于又变成静默少照片(2026-10-03 补)
        const skipped = Number(res.headers.get('X-Album-Skipped') || '0')
        const truncated = Number(res.headers.get('X-Album-Truncated') || '0')
        const blob = await res.blob()
        clearInterval(timer)
        reportLoss({ skipped, truncated })

        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `溪溪成长影集-${stamp}.html`
        a.click()
        URL.revokeObjectURL(url)
        setProgress(100)
      } else if (exportType === 'book') {
        // PDF 成长册:按天聚合图文排版,微信内可直接预览
        const timer = setInterval(() => setProgress(p => Math.min(p + 4, 95)), 1200)
        const res = await fetch('/api/export/book', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: photos.filter(p => p.type !== 'video').map(p => p.id) }),
        })
        clearInterval(timer)
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || `服务器错误(${res.status})`)
        }
        const truncated = Number(res.headers.get('X-Book-Truncated') || '0')
        const blob = await res.blob()
        // 视频不进册(PDF 承载不了动图),封面已标注,这里也提示一次,避免"少了几个?"
        reportLoss({
          truncated,
          extra: videoCount > 0 ? `${videoCount} 个视频未收入 PDF(见封面标注)` : undefined,
        })
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `溪溪成长册-${stamp}.pdf`
        a.click()
        URL.revokeObjectURL(url)
        setProgress(100)
      } else if (exportType === 'backup') {
        // 全量备份包:原始媒体 + 实况 + 封面 + manifest,流式 ZIP(体积≈媒体总量,浏览器显示下载进度)
        const res = await fetch('/api/export/backup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || `服务器错误(${res.status})`)
        }
        // 备份的核心承诺是"完整",所以缺文件必须当场说,而不是等恢复时才发现
        const missing = Number(res.headers.get('X-Backup-Missing') || '0')
        const backedUpPhotos = Number(res.headers.get('X-Backup-Photos') || '0')
        const blob = await res.blob()
        reportLoss({
          missing,
          extra: `已备份 ${backedUpPhotos} 条照片记录`, // 全部齐全时也给个确认
        })
        const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `溪溪影集备份-${stamp}.zip`
        a.click()
        URL.revokeObjectURL(url)
        setProgress(100)
      } else if (exportType === 'video') {
        // 幻灯片视频:后台任务模式(编码数分钟)——启动后轮询进度,完成后自动下载
        const ids = overrideVideoIds ?? videoImageIds
        if (ids.length === 0) throw new Error('没有可入册的照片')
        await runVideoExport(ids)
      }
    } catch (error) {
      console.error('Export failed:', error)
        alert('导出失败：' + ((error as Error).message || '请重试'))
    } finally {
      setIsExporting(false)
      setVideoStep(null)
    }
  }

  const imageCount = photos.filter(p => p.type !== 'video').length
  const videoCount = photos.length - imageCount
  const liveCount = photos.filter(p => !!p.livePhotoVideoPath).length

  const exportOptions = [
    {
      type: 'html' as const,
      icon: Image,
      title: 'HTML 分享相册',
      description: `复刻影集页:欢迎语横幅+轮播背景+瀑布流,照片视频全自包含(当前 ${photos.length} 项${videoCount > 0 ? `,含 ${videoCount} 个视频` : ''},生成 1~3 分钟)`,
      available: photos.length > 0,
    },
    {
      type: 'book' as const,
      icon: BookOpen,
      title: 'PDF 成长册',
      description: `按天聚合的图文排版,微信点开即看无需解压(当前 ${imageCount} 张,预计 15~25MB)`,
      available: imageCount > 0,
    },
    {
      type: 'backup' as const,
      icon: DatabaseBackup,
      title: '全量备份包',
      description: `原始画质照片/视频 + 实况 + 元数据清单,用于备份迁移(约等于媒体库总量,数 GB,耗时较长)`,
      available: true,
    },
    {
      type: 'video' as const,
      icon: Film,
      title: '幻灯片视频',
      description: `照片缓推+转场的 1080p MP4(无声),最多 ${SLIDESHOW.MAX_PHOTOS} 张;>60 张自动缩短单张停留;可手动挑选`,
      available: imageCount > 0,
    },
    {
      type: 'json' as const,
      icon: FileText,
      title: 'JSON 数据',
      description: '导出照片元数据（描述、标签等）',
      available: true,
    },
  ]

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center"
      onClick={() => { if (videoStep === null && !isExporting) onClose() }}
    >
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[92dvh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
          <h3 className="text-lg font-medium text-gray-800 dark:text-gray-100">导出影集</h3>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X size={20} className="text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* 中间内容区:小屏(横屏手机/矮窗口)可滚动,头尾固定 */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="p-4 space-y-3">
          {exportOptions.map((option) => {
            const Icon = option.icon
            return (
              <button
                key={option.type}
                onClick={() => switchType(option.type)}
                disabled={!option.available}
                className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
                  exportType === option.type
                    ? 'border-primary bg-primary/5'
                    : 'border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600'
                } ${!option.available ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    exportType === option.type ? 'bg-primary/10 text-primary' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                  }`}>
                    <Icon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-800 dark:text-gray-100">{option.title}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{option.description}</div>
                    {!option.available && (
                      <div className="text-xs text-amber-600 dark:text-amber-400 mt-1">开发中</div>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
          </div>

          {/* 导出后的如实提示:丢件/缺文件/上限截断都在这里说明,不静默少给 */}
          {notice && (
            <div
              role="status"
              data-testid="export-notice"
              className={`mx-4 mb-3 px-3 py-2.5 rounded-lg text-xs leading-relaxed border ${
                notice.tone === 'warn'
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                  : 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300'
              }`}
            >
              {notice.text}
            </div>
          )}

          {exportType === 'html' && liveCount > 0 && (
            <label className="mx-4 mb-3 flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-gray-100 dark:border-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeLive}
                onChange={(e) => setIncludeLive(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                包含实况动效
                <span className="text-xs text-gray-400 dark:text-gray-500 ml-1.5">
                  {liveCount} 张可含,按住照片看动态;体积增加约 {Math.ceil(liveCount * 0.45)}MB,生成更久
                </span>
              </span>
            </label>
          )}

          {/* 视频来源选择步骤:当前筛选 / 手动挑选 */}
          {exportType === 'video' && videoStep === 'choose' && (
            <div className="mx-4 mb-3 space-y-2">
              <p className="text-xs text-gray-500 dark:text-gray-400">选择视频的照片来源:</p>
              <button
                type="button"
                onClick={() => handleExport()}
                disabled={isExporting || videoImageIds.length === 0}
                className="w-full p-3.5 rounded-xl border-2 border-gray-100 dark:border-gray-700 hover:border-primary/60 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <CheckSquare size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 dark:text-gray-100">使用当前筛选</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    影集页当前展示的 {videoImageIds.length} 张照片(不含视频)
                    {videoImageIds.length > SLIDESHOW.MAX_PHOTOS && ` · 超出上限将取前 ${SLIDESHOW.MAX_PHOTOS} 张`}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setVideoStep('picker')}
                disabled={isExporting || imageCount === 0}
                className="w-full p-3.5 rounded-xl border-2 border-gray-100 dark:border-gray-700 hover:border-primary/60 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 flex items-center justify-center shrink-0">
                  <LayoutGrid size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 dark:text-gray-100">手动挑选</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">网格中点选/拖动刷选,支持 Shift 连选与 Ctrl 加减</div>
                </div>
              </button>
            </div>
          )}
        </div>

        {isExporting && (
          <div className="px-4 pb-2 shrink-0">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <Loader size={16} className="animate-spin" />
              导出中.. {progress}%
            </div>
            <div className="mt-2 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-3 px-4 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            取消
          </button>
          {!(exportType === 'video' && videoStep !== null) && (
            <button
              onClick={() => handleExport()}
              disabled={isExporting}
              className="flex-1 py-3 px-4 rounded-lg text-sm font-medium bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isExporting ? (
                <>
                  <Loader size={16} className="animate-spin" />
                  导出中..
                </>
              ) : (
                <>
                  <Download size={16} />
                  {exportType === 'video' ? '使用当前筛选导出' : '开始导出'}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 手动挑选选择器:独立全屏层,确认后回传 ids 进入导出 */}
      {videoStep === 'picker' && (
        <VideoPhotoPicker
          photos={photos}
          onConfirm={(ids) => {
            setVideoStep(null)
            handleExport(ids)
          }}
          onCancel={() => setVideoStep(null)}
        />
      )}
    </div>
  )
}
