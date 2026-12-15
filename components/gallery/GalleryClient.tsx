'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { usePhotoStore } from '@/lib/store'
import { useShallow } from 'zustand/react/shallow'
import { useUrlFilterState } from '@/lib/hooks/useUrlFilterState'
import { filterAndSortPhotos } from '@/lib/gallery/filter-sort'
import { useAutoPlay, useKeyboard, useWelcomeTextHeight, useGalleryEdit, usePhotoModal, useDragUpload } from '@/lib/hooks'
import GalleryHeader from '@/components/header/GalleryHeader'
import PhotoGrid from '@/components/gallery/PhotoTileGrid'
import PhotoModal from '@/components/gallery/PhotoModal'
import EditPanel from '@/components/editor/EditPanel'
import UploadEditPanel from '@/components/editor/UploadEditPanel'
import ShareModal from '@/components/share/ShareModal'
import MusicPlayer from '@/components/music/MusicPlayer'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ExportPanel from '@/components/export/ExportPanel'
import TypingAnimation from '@/components/welcome/TypingAnimation'
import type { TypingAnimationRef } from '@/components/welcome/TypingAnimation'
import GalleryWelcomeBackground from '@/components/gallery/GalleryWelcomeBackground'
import CarouselEditor from '@/components/gallery/CarouselEditor'
import WelcomeTextEditor from '@/components/gallery/WelcomeTextEditor'
import type { CarouselItem } from '@/lib/services/carousel'
import { WELCOME_MESSAGE, AUTO_PLAY_INTERVAL } from '@/lib/constants'
import { isReadOnlyMode } from '@/lib/share-mode'
import { 
  updatePhoto, 
  deletePhoto,
  saveAllPhotos,
  setPhotoFavoriteAction
} from '@/lib/actions/photos'
import { uploadPhoto } from '@/lib/actions/upload'
import { setCarouselPhotoIds } from '@/lib/actions/carousel'
import { saveWelcomeMessage } from '@/lib/actions/welcome'
import { Upload, Images, Pencil } from 'lucide-react'
import type { Photo } from '@/types'

interface GalleryClientProps {
  initialPhotos: Photo[]
  initialCarouselItems: CarouselItem[]
  // demo 模式：示例照片不在数据库里，任何编辑/上传/删除入口都必须关闭。
  demoMode?: boolean
}

export default function GalleryClient({ initialPhotos, initialCarouselItems, demoMode = false }: GalleryClientProps) {
  const router = useRouter()
  const {
    isWelcomePage,
    isEditMode,
    setIsWelcomePage,
    toggleEditMode,
    setIsEditMode,
    showExportPanel,
    setShowExportPanel,
  } = usePhotoStore(useShallow((s) => ({
    isWelcomePage: s.isWelcomePage,
    isEditMode: s.isEditMode,
    setIsWelcomePage: s.setIsWelcomePage,
    toggleEditMode: s.toggleEditMode,
    setIsEditMode: s.setIsEditMode,
    showExportPanel: s.showExportPanel,
    setShowExportPanel: s.setShowExportPanel,
  })))
  
  const {
    sortType,
    searchQuery,
    filter,
    setSortType,
    setSearchQuery,
    setFilter,
    clearFilter,
  } = useUrlFilterState()
  
  const { 
    editState, 
    startEditMode, 
    exitEditMode, 
    updateLocalPhoto, 
    deleteLocalPhoto, 
    reorderPhotos, 
    addPendingUpload, 
    undoChanges, 
    clearEditState 
  } = useGalleryEdit()
  
  const {
    isModalOpen,
    currentPhotoIndex,
    animationOrigin,
    photoCardRefs,
    openModal,
    closeModal,
    nextPhoto,
    prevPhoto,
    scrollToCurrentPhoto,
    getFirstVisiblePhotoIndex,
  } = usePhotoModal()
  
  const { isPageDragging, handleDragEnter, handleDragOver, handleDragLeave, handleDrop } = useDragUpload(isEditMode)
  
  const [isReadOnly, setIsReadOnly] = useState(false)
  const [customWelcomeMessage, setCustomWelcomeMessage] = useState<string>("")
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos)
  const pendingCoverPollRef = useRef(0)
  const typingAnimationRef = useRef<TypingAnimationRef>(null)
  const welcomeContainerHeight = useWelcomeTextHeight(typingAnimationRef, { padding: 24, minHeight: 120 })
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [isMusicPlayerOpen, setIsMusicPlayerOpen] = useState(false)
  const [editingPhoto, setEditingPhoto] = useState<string | null>(null)

  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null)
  const [showUploadPanel, setShowUploadPanel] = useState(false)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [carouselItems, setCarouselItems] = useState<CarouselItem[]>(initialCarouselItems)
  const [isCarouselEditorOpen, setIsCarouselEditorOpen] = useState(false)
  const [isWelcomeEditorOpen, setIsWelcomeEditorOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 筛选/排序契约在 lib/gallery/filter-sort.ts(纯函数,有单测锁定)
  const filteredPhotos = useMemo(
    () =>
      filterAndSortPhotos(isEditMode ? editState.localPhotos : photos, {
        searchQuery,
        filter,
        sortType,
      }),
    [isEditMode, editState.localPhotos, photos, searchQuery, sortType, filter],
  )

  const { isAutoPlaying, toggleAutoPlay, stopAutoPlay } = useAutoPlay(filteredPhotos.length)

  useEffect(() => {
    if (isWelcomePage) {
      setIsWelcomePage(false)
    }
  }, [isWelcomePage, setIsWelcomePage, ])

  useEffect(() => {
    // demo 模式强制只读：示例照片没有对应的数据库行，写接口一律不可用。
    setIsReadOnly(isReadOnlyMode() || demoMode)
  }, [demoMode])

  // Fetch custom welcome message from API
  useEffect(() => {
    // demo 模式不读数据库设置，避免无库环境下产生无意义的 500 请求。
    if (demoMode) return
    fetch(`/api/settings/welcome`)
      .then(res => res.json())
      .then(data => {
        if (data.welcomeMessage && data.hasCustomMessage) {
          setCustomWelcomeMessage(data.welcomeMessage)
        }
      })
      .catch(err => console.error("Failed to fetch welcome message:", err))
  }, [demoMode])

  // 编辑态不同步 prop→state,避免拖拽/删除中途被刷新覆盖;非编辑态采用服务器最新数据,
  // 修复此前 router.refresh() 后 state 不更新的隐性缺陷(上传/删除/封面轮询都依赖此)。
  useEffect(() => {
    if (isEditMode) return
    setPhotos(initialPhotos)
  }, [initialPhotos, isEditMode])

  // 轮询:有待生成封面的视频(null thumbnailPath)时每 2s router.refresh,让阶段1 的 1080 忠实帧
  // 一就绪就立刻显现(缩短占位空窗);编辑态则停。无待生成封面也会清零计数并停,避免无谓重渲染。
  // 阶段2 的 4K 覆盖后靠 updatedAt 破缓存,在下次刷新/导航自动从 1080 升级到 4K。
  // 护栏:若封面永久生成失败(ffmpeg 罕见失败等),最多轮询 ~90 次(约 3 分钟)后停止,避免持续刷新。
  useEffect(() => {
    if (isEditMode) return
    const hasPending = photos.some((p) => p.type === 'video' && !p.thumbnailPath)
    if (!hasPending) {
      pendingCoverPollRef.current = 0
      return
    }
    if (pendingCoverPollRef.current >= 90) return
    pendingCoverPollRef.current += 1
    const id = setInterval(() => router.refresh(), 2000)
    return () => clearInterval(id)
  }, [photos, isEditMode, router])


  // 自动播放节奏:照片按固定间隔切换;当前项为视频时不走间隔,
  // 等视频自然播完(onVideoEnded)再切换,保证视频完整播放。
  const isCurrentVideo = filteredPhotos[currentPhotoIndex]?.type === 'video'

  useEffect(() => {
    if (!isAutoPlaying || !isModalOpen) return
    if (isCurrentVideo) return // 视频:由 onVideoEnded 驱动,暂停间隔
    const timer = setTimeout(() => {
      nextPhoto(filteredPhotos.length)
    }, AUTO_PLAY_INTERVAL)
    return () => clearTimeout(timer)
  }, [isAutoPlaying, isModalOpen, currentPhotoIndex, filteredPhotos.length, nextPhoto, isCurrentVideo])

  const handleVideoEnded = useCallback(() => {
    if (isAutoPlaying && isModalOpen) {
      nextPhoto(filteredPhotos.length)
    }
  }, [isAutoPlaying, isModalOpen, filteredPhotos.length, nextPhoto])

  // 开启自动播放时若当前视频已处于 ended 状态,ended 不会再触发——立即推进
  // (单视频集 nextPhoto 取模回原位,效果即重新播放,不会停摆;会审 P2-14)
  const handleAutoPlayToggleFixed = useCallback(() => {
    const wasPlaying = isAutoPlaying
    toggleAutoPlay()
    if (!wasPlaying && isModalOpen && isCurrentVideo) {
      const v = document.querySelector('video[controls]') as HTMLVideoElement | null
      if (v && v.ended) {
        nextPhoto(filteredPhotos.length)
      }
    }
  }, [isAutoPlaying, isModalOpen, isCurrentVideo, toggleAutoPlay, nextPhoto, filteredPhotos.length])

  const handlePhotoClick = useCallback((index: number) => {
    openModal(index, filteredPhotos)
  }, [openModal, filteredPhotos])

  const handleAutoPlayToggle = useCallback(() => {
    if (!isModalOpen) {
      const firstVisibleIndex = getFirstVisiblePhotoIndex(filteredPhotos)
      openModal(firstVisibleIndex, filteredPhotos)
    }
    toggleAutoPlay()
  }, [isModalOpen, getFirstVisiblePhotoIndex, filteredPhotos, openModal, toggleAutoPlay])

  const handleModalClose = useCallback(() => {
    closeModal()
    stopAutoPlay()
  }, [closeModal, stopAutoPlay])

  const handlePrevPhoto = useCallback(() => {
    prevPhoto(filteredPhotos.length)
  }, [prevPhoto, filteredPhotos.length])

  const handleNextPhoto = useCallback(() => {
    nextPhoto(filteredPhotos.length)
  }, [nextPhoto, filteredPhotos.length])

  const handleEditPhoto = useCallback((photoId: string) => {
    setEditingPhoto(photoId)
  }, [])
  const handleSaveEdit = useCallback(async (data: { date: string; description: string; tags: string[] }) => {
    if (!editingPhoto) return
    const updates = {
      description: data.description,
      tags: data.tags.map(tag => ({ id: crypto.randomUUID(), name: tag })),
      date: data.date,
    }
    if (isEditMode) {
      updateLocalPhoto(editingPhoto, {
        ...updates,
        date: new Date(data.date),
      })
    } else {
      await updatePhoto({ id: editingPhoto, data: updates })
      setPhotos(prev => prev.map(p =>
        p.id === editingPhoto ? { ...p, description: data.description, tags: data.tags.map(tag => ({ id: crypto.randomUUID(), name: tag })), date: new Date(data.date) } : p
      ))
    }
    setEditingPhoto(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- setPhotos 用 prev updater 有意不依赖 photos,避免每次 photos 变重建回调
  }, [editingPhoto, isEditMode, updateLocalPhoto, updatePhoto, setPhotos])

  const handleDeletePhoto = useCallback(async (photoId: string) => {
    const photo = photos.find(p => p.id === photoId)
    if (photo) {
      await deletePhoto({ id: photoId, filename: photo.filename })
      setPhotos(prev => prev.filter(p => p.id !== photoId))
      if (isModalOpen && filteredPhotos[currentPhotoIndex]?.id === photoId) {
        closeModal()
      }
    }
  }, [photos, isModalOpen, filteredPhotos, currentPhotoIndex, closeModal])

  // 收藏开关:乐观更新本地列表态(函数式更新,失败仅回滚该张,不吞并发更新)。
  // 编辑态不开放收藏入口(localPhotos 由 useGalleryEdit 持有),故无需同步编辑态。
  const handleToggleFavorite = useCallback(async (photoId: string, next: boolean) => {
    const flip = (v: boolean) => (list: Photo[]) => list.map(p => (p.id === photoId ? { ...p, isFavorite: v } : p))
    setPhotos(flip(next))
    const result = await setPhotoFavoriteAction({ id: photoId, isFavorite: next })
    if (!result.success) {
      setPhotos(flip(!next))
      console.error('Failed to set favorite:', result.error)
    }
  }, [])

  const handleReturnToWelcome = useCallback(() => {
    router.push('/home')
  }, [router])

  const handleEditToggle = useCallback(() => {
    if (!isEditMode) {
      startEditMode(photos)
      toggleEditMode()
    } else {
      if (editState.hasUnsavedChanges) {
        setShowExitConfirm(true)
      } else {
        setIsEditMode(false)
        clearEditState()
      }
    }
  }, [isEditMode, photos, startEditMode, toggleEditMode, editState.hasUnsavedChanges, setIsEditMode, clearEditState])

  const handleSaveChanges = useCallback(async () => {
    try {
      for (const [tempId, file] of editState.pendingUploads) {
        const photo = editState.localPhotos.find(p => p.id === tempId)
        if (!photo) continue

        const result = await uploadPhoto({
          file,
          description: photo.description || '',
          tags: photo.tags?.map(t => t.name) || [],
          customDate: photo.date instanceof Date 
            ? photo.date.toISOString().split('T')[0] 
            : typeof photo.date === 'string' 
              ? photo.date 
              : new Date().toISOString().split('T')[0]
        })

        if (!result.success) {
          console.error('Failed to upload photo:', result.error)
        }
      }

      for (const photoId of editState.pendingDeletes) {
        const photo = editState.localPhotos.find(p => p.id === photoId)
        if (photo) {
          await deletePhoto({ id: photoId, filename: photo.filename })
        }
      }

      const photosToSave = editState.localPhotos
        .filter(p => !p.id.startsWith('temp-'))
        .map(p => ({
        id: p.id,
        filename: p.filename,
        path: p.path,
        date: p.date instanceof Date ? p.date.toISOString().split('T')[0] : p.date,
        exifDate: p.exifDate instanceof Date ? p.exifDate.toISOString().split('T')[0] : p.exifDate,
        description: p.description || null,
        order: p.order,
        tags: p.tags,
        type: p.type || 'image',
        dateModified: p.dateModified || false,
      }))

      await saveAllPhotos({ photos: photosToSave })

      
      clearEditState()
      setIsEditMode(false)
      setPhotos(editState.localPhotos.filter(p => !p.id.startsWith('temp-')))
    } catch (error) {
      console.error('Failed to save changes:', error)
    }
  }, [editState, clearEditState, setIsEditMode])

  const handleExitEditMode = useCallback(() => {
    setShowExitConfirm(false)
    clearEditState()
    setIsEditMode(false)
  }, [clearEditState, setIsEditMode])

  const handleUploadClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPendingUploadFile(file)
      setShowUploadPanel(true)
    }
    e.target.value = ''
  }, [])

  const handleUpload = useCallback(async (data: { description: string; tags: string[]; date: string }) => {
    if (!pendingUploadFile) return

    if (isEditMode) {
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const newPhoto: Photo = {
        id: tempId,
        filename: pendingUploadFile.name,
        path: `./photos/${pendingUploadFile.name}`,
        date: new Date(data.date),
        exifDate: new Date(data.date),
        description: data.description,
        order: editState.localPhotos.length,
        isCover: false,
        tags: data.tags.map(tag => ({ id: crypto.randomUUID(), name: tag })),
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      
      addPendingUpload(tempId, pendingUploadFile, newPhoto)
      setPendingUploadFile(null)
      setShowUploadPanel(false)
    } else {
      const result = await uploadPhoto({
        file: pendingUploadFile,
        description: data.description,
        tags: data.tags,
        customDate: data.date
      })

      if (result.success) {
        setPendingUploadFile(null)
        setShowUploadPanel(false)
        router.refresh()
      } else {
        console.error('Upload failed:', result.error)
      }
    }
  }, [pendingUploadFile, isEditMode, editState.localPhotos.length, addPendingUpload, router])

  const handleFileDrop = useCallback((file: File) => {
    setPendingUploadFile(file)
    setShowUploadPanel(true)
  }, [])

  // 保存轮播照片:调用 server action 整体替换并更新本地状态
  const handleSaveCarousel = useCallback(async (photoIds: string[]) => {
    const result = await setCarouselPhotoIds(photoIds)
    if (result.success && result.data) {
      setCarouselItems(result.data)
    } else {
      console.error('Failed to save carousel:', result.error)
    }
  }, [])

  // 保存欢迎语:调用 server action 更新 settings.welcomeMessage 并刷新本地 TypingAnimation
  const handleSaveWelcome = useCallback(async (message: string) => {
    const result = await saveWelcomeMessage(message)
    if (result.success && result.welcomeMessage !== undefined) {
      setCustomWelcomeMessage(result.welcomeMessage)
    } else {
      console.error('Failed to save welcome message:', result.error)
    }
  }, [])

  useKeyboard({
    onEscape: () => {
      // 顺序即 z-index 优先级:最上层的上传面板最先响应,否则 Esc 会关掉底下的弹层而面板不动
      if (showUploadPanel) {
        setShowUploadPanel(false)
        setPendingUploadFile(null)
      }
      else if (showExportPanel) setShowExportPanel(false)
      else if (isModalOpen) handleModalClose()
      else if (isShareModalOpen) setIsShareModalOpen(false)
      else if (isMusicPlayerOpen) setIsMusicPlayerOpen(false)
      else if (editingPhoto) setEditingPhoto(null)
    },
    onArrowLeft: undefined,
    onArrowRight: undefined,
    onSpace: undefined,
    enabled: true,
  })
  // 弹层内的导航键(方向/空格/焦点陷阱)由 PhotoModal 的 useModalKeyboard 统一处理:
  // 两处都绑定会让一次按键翻 2 张、空格双 toggle 互相抵消;Escape 归这里管层级关闭

  return (
    <div
      className="min-h-dvh bg-background dark:bg-gray-900"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => handleDrop(e, handleFileDrop)}
    >
      {isPageDragging && isEditMode && (
        <div className="fixed inset-0 bg-primary/10 dark:bg-primary/5 border-[3px] border-dashed border-primary/70 dark:border-primary/50 animate-pulse z-50 flex items-center justify-center pointer-events-none">
          <div className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-3xl p-8 shadow-2xl ring-1 ring-black/5 dark:ring-white/10">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/15 ring-4 ring-primary/10 flex items-center justify-center">
                <Upload size={32} className="text-primary" />
              </div>
              <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">释放文件以上传</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">支持图片和视频格式</p>
            </div>
          </div>
        </div>
      )}
      
      <GalleryHeader
        isAutoPlaying={isAutoPlaying}
        isEditMode={isEditMode}
        onAutoPlayToggle={handleAutoPlayToggle}
        onShareClick={() => setIsShareModalOpen(true)}
        onMusicClick={() => setIsMusicPlayerOpen(true)}
        onReturnToWelcome={handleReturnToWelcome}
        photosCount={filteredPhotos.length}
        onEditToggle={handleEditToggle}
        photos={photos}

        hasUnsavedChanges={editState.hasUnsavedChanges}
        onSave={handleSaveChanges}
        onUndo={undoChanges}
        onUpload={handleUploadClick}
        onExportClick={() => setShowExportPanel(true)}
        isReadOnly={isReadOnly}
        sortType={sortType}
        onSortChange={setSortType}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        onClearFilter={clearFilter}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="pt-header">
        <div className="bg-white dark:bg-gray-800 py-2 w-full">
          <div className="container-main">
            <div 
              className="w-full text-center relative overflow-hidden rounded-xl group/carousel"
              style={{ height: `${welcomeContainerHeight}px` }}
            >
              <GalleryWelcomeBackground items={carouselItems} />
              {isEditMode && (
                <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 opacity-0 group-hover/carousel:opacity-100 transition-opacity duration-300">
                  <button
                    onClick={() => setIsWelcomeEditorOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 ring-1 ring-white/15 text-white text-xs font-semibold backdrop-blur-md shadow-lg hover:bg-black/65 hover:ring-white/40 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-95 transition-all"
                    title="编辑欢迎语"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    编辑欢迎语
                  </button>
                  <button
                    onClick={() => setIsCarouselEditorOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 ring-1 ring-white/15 text-white text-xs font-semibold backdrop-blur-md shadow-lg hover:bg-black/65 hover:ring-white/40 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-95 transition-all"
                    title="管理轮播照片"
                  >
                    <Images className="w-3.5 h-3.5" />
                    管理轮播
                  </button>
                </div>
              )}
              <div className="relative z-10 py-3">
                <TypingAnimation ref={typingAnimationRef} text={customWelcomeMessage || WELCOME_MESSAGE} />
              </div>
            </div>
          </div>
        </div>

        <PhotoGrid
          photos={filteredPhotos}
          onPhotoClick={handlePhotoClick}
          isEditMode={isEditMode}
          onEditPhoto={handleEditPhoto}
          onDeletePhoto={isEditMode ? deleteLocalPhoto : handleDeletePhoto}
          onReorder={isEditMode ? reorderPhotos : undefined}
          onToggleFavorite={isEditMode ? undefined : handleToggleFavorite}
          highlightedPhotoId={isModalOpen ? filteredPhotos[currentPhotoIndex]?.id : null}
          photoCardRefs={photoCardRefs}
        />
      </div>

      {isModalOpen && filteredPhotos[currentPhotoIndex] && (
        <PhotoModal
          photo={filteredPhotos[currentPhotoIndex]}
          photos={filteredPhotos}
          onClose={handleModalClose}
          onPrev={handlePrevPhoto}
          onNext={handleNextPhoto}
          currentIndex={currentPhotoIndex}
          total={filteredPhotos.length}
          isAutoPlaying={isAutoPlaying}
          onAutoPlayToggle={handleAutoPlayToggleFixed}
          onVideoEnded={handleVideoEnded}
          onToggleFavorite={isReadOnly ? undefined : () => handleToggleFavorite(filteredPhotos[currentPhotoIndex].id, !filteredPhotos[currentPhotoIndex].isFavorite)}
          scrollToCurrentPhoto={() => scrollToCurrentPhoto(filteredPhotos)}
          animationOrigin={animationOrigin}
        />
      )}

      {editingPhoto && (
        <EditPanel
          photo={(isEditMode ? editState.localPhotos : photos).find((p) => p.id === editingPhoto)}
          onSave={handleSaveEdit}
          onClose={() => setEditingPhoto(null)}
        />
      )}

      {isShareModalOpen && (
        <ShareModal onClose={() => setIsShareModalOpen(false)} />
      )}

      {isMusicPlayerOpen && (
        <MusicPlayer onClose={() => setIsMusicPlayerOpen(false)} />
      )}

      {showExportPanel && (
        <ExportPanel photos={filteredPhotos} onClose={() => setShowExportPanel(false)} />
      )}

      {showUploadPanel && (
        <UploadEditPanel
          file={pendingUploadFile}
          isOpen={showUploadPanel}
          onClose={() => {
            setShowUploadPanel(false)
            setPendingUploadFile(null)
          }}
          onUploadComplete={() => {
            setShowUploadPanel(false)
            setPendingUploadFile(null)
            router.refresh()
          }}
        />
      )}

      <CarouselEditor
        isOpen={isCarouselEditorOpen}
        onClose={() => setIsCarouselEditorOpen(false)}
        carouselItems={carouselItems}
        allPhotos={photos}
        onSave={handleSaveCarousel}
      />

      <WelcomeTextEditor
        isOpen={isWelcomeEditorOpen}
        onClose={() => setIsWelcomeEditorOpen(false)}
        currentMessage={customWelcomeMessage}
        defaultMessage={WELCOME_MESSAGE}
        onSave={handleSaveWelcome}
      />

      <ConfirmDialog
        isOpen={showExitConfirm}
        title="退出编辑模式"
        message="您有未保存的修改，确定要退出吗？未保存的修改将会丢失。"
        confirmText="放弃修改"
        cancelText="继续编辑"
        onConfirm={handleExitEditMode}
        onCancel={() => setShowExitConfirm(false)}
      />
    </div>
  )
}

