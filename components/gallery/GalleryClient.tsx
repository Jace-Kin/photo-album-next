'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { usePhotoStore } from '@/lib/store'
import { useUrlFilterState } from '@/lib/hooks/useUrlFilterState'
import { useAutoPlay, useKeyboard, useWelcomeTextHeight, useGalleryEdit, usePhotoModal, useDragUpload } from '@/lib/hooks'
import GalleryHeader from '@/components/header/GalleryHeader'
import PhotoGrid from '@/components/gallery/PhotoGrid'
import PhotoModal from '@/components/gallery/PhotoModal'
import UploadEditPanel from '@/components/editor/UploadEditPanel'
import ShareModal from '@/components/share/ShareModal'
import MusicPlayer from '@/components/music/MusicPlayer'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import GalleryWelcomeBackground from '@/components/gallery/GalleryWelcomeBackground'
import { isReadOnlyMode } from '@/lib/share-mode'
import { 
  updatePhoto, 
  deletePhoto,
  reorderPhotos,
  saveAllPhotos,
} from '@/lib/actions/photos'
import { uploadPhoto } from '@/lib/actions/upload'
import { Upload } from 'lucide-react'
import type { Photo } from '@/types'

interface GalleryClientProps {
  initialPhotos: Photo[]
}

export default function GalleryClient({ initialPhotos }: GalleryClientProps) {
  const router = useRouter()
  const {
    isWelcomePage,
    isEditMode,
    toggleEditMode,
    showExportPanel,
    setShowExportPanel,
  } = usePhotoStore()
  
  const {
    sortType,
    searchQuery,
    filter,
    setSortType,
    setSearchQuery,
    setFilter,
    clearFilter,
  } = useUrlFilterState()
  
  const photoModalHook = usePhotoModal()
  const {
    isModalOpen,
    openModal,
    closeModal,
    nextPhoto,
    prevPhoto,
    scrollToCurrentPhoto,
  } = photoModalHook

  const [isUploading, setIsUploading] = useState(false)
  const [showUploadPanel, setShowUploadPanel] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [showMusicPlayer, setShowMusicPlayer] = useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = useState<{
    title: string
    message: string
    onConfirm: () => void
    onCancel: () => void
  } | null>(null)

  const {
    isAutoPlaying,
    toggleAutoPlay,
  } = useAutoPlay(initialPhotos.length)

  useKeyboard({
    onEscape: () => {
      if (isModalOpen) closeModal()
      else if (isEditMode) toggleEditMode()
    },
    onArrowLeft: isModalOpen ? () => prevPhoto(initialPhotos.length) : undefined,
    onArrowRight: isModalOpen ? () => nextPhoto(initialPhotos.length) : undefined,
    onSpace: isModalOpen ? toggleAutoPlay : undefined,
  })

  const filteredAndSortedPhotos = useMemo(() => {
    let result = [...initialPhotos]

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        (p) =>
          p.description?.toLowerCase().includes(q) ||
          p.filename.toLowerCase().includes(q) ||
          p.tags.some((t) => t.name.toLowerCase().includes(q))
      )
    }

    if (filter.tags?.length) {
      result = result.filter((p) =>
        filter.tags.every((tag) => p.tags.some((t) => t.name === tag))
      )
    }

    result.sort((a, b) => {
      const dateA = a.date.getTime()
      const dateB = b.date.getTime()
      return sortType === 'asc' ? dateA - dateB : dateB - dateA
    })

    return result
  }, [initialPhotos, searchQuery, filter.tags, sortType])

  const handleUpdatePhoto = useCallback(async (id: string, updates: { description?: string | null; tags?: string[]; date?: string }) => {
    await updatePhoto({ id, data: { ...updates, tags: updates.tags?.map((t) => ({ name: t })) } })
    router.refresh()
  }, [router])

  const handleDeletePhoto = useCallback(async (photoId: string) => {
    await deletePhoto({ id: photoId })
    router.refresh()
  }, [router])

  const handleReorderPhotos = useCallback(async (photos: Photo[]) => {
    await reorderPhotos({ photos: photos.map((p, index) => ({ id: p.id, order: index })) })
    router.refresh()
  }, [router])

  const handleUpload = useCallback(async (file: File, description?: string, tags?: string[], customDate?: string) => {
    setIsUploading(true)
    try {
      const buffer = Buffer.from(await file.arrayBuffer())
      await uploadPhoto({ file, description, tags, customDate })
      router.refresh()
    } finally {
      setIsUploading(false)
    }
  }, [router])

  const handleSaveAllPhotos = useCallback(async (photos: Photo[]) => {
    try {
      await saveAllPhotos({ photos })
      router.refresh()
    } catch (error) {
      console.error('Failed to save photos:', error)
    }
  }, [router])

  const {
    isPageDragging,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
  } = useDragUpload(isEditMode)

  if (isWelcomePage) {
    return null
  }

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100 dark:from-gray-900 dark:to-gray-800"
      onDragEnter={isEditMode ? handleDragEnter : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <GalleryWelcomeBackground />
      
      <GalleryHeader
        isAutoPlaying={isAutoPlaying}
        isEditMode={isEditMode}
        onAutoPlayToggle={toggleAutoPlay}
        onShareClick={() => setShowShareModal(true)}
        onMusicClick={() => setShowMusicPlayer(true)}
        onReturnToWelcome={() => {}}
        photosCount={filteredAndSortedPhotos.length}
        onEditToggle={toggleEditMode}
        photos={filteredAndSortedPhotos}
        onFilter={() => {}}
        hasUnsavedChanges={false}
        onSave={() => {}}
        onUndo={() => {}}
        onUpload={() => setShowUploadPanel(true)}
        sortType={sortType}
        onSortChange={setSortType}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filter={filter}
        onFilterChange={setFilter}
        onClearFilter={clearFilter}
        isReadOnly={isReadOnlyMode()}
      />

      <main className="relative z-10 px-4 pt-20 pb-8">
        <div className="max-w-7xl mx-auto">
          <PhotoGrid
            photos={filteredAndSortedPhotos}
            isEditMode={isEditMode}
            onPhotoClick={(index) => openModal(index, filteredAndSortedPhotos)}
            onEditPhoto={(id) => handleUpdatePhoto(id, {})}
            onDeletePhoto={handleDeletePhoto}
            onReorder={isEditMode ? handleReorderPhotos : undefined}
            highlightedPhotoId={undefined}
            photoCardRefs={undefined as any}
          />
        </div>
      </main>

      {isModalOpen && (
        <PhotoModal
          photo={initialPhotos[photoModalHook.currentPhotoIndex]}
          onClose={closeModal}
          onPrev={() => prevPhoto(initialPhotos.length)}
          onNext={() => nextPhoto(initialPhotos.length)}
          currentIndex={photoModalHook.currentPhotoIndex}
          total={initialPhotos.length}
          isAutoPlaying={isAutoPlaying}
          onAutoPlayToggle={toggleAutoPlay}
          scrollToCurrentPhoto={() => scrollToCurrentPhoto(filteredAndSortedPhotos)}
        />
      )}

      {showUploadPanel && (
        <UploadEditPanel
          file={null}
          isOpen={showUploadPanel}
          onClose={() => setShowUploadPanel(false)}
          onUploadComplete={() => {}}
        />
      )}

      {showShareModal && (
        <ShareModal onClose={() => setShowShareModal(false)} />
      )}

      {showMusicPlayer && (
        <MusicPlayer onClose={() => setShowMusicPlayer(false)} />
      )}

      {showConfirmDialog && (
        <ConfirmDialog
          title={showConfirmDialog.title}
          message={showConfirmDialog.message}
          onConfirm={showConfirmDialog.onConfirm}
          onCancel={showConfirmDialog.onCancel}
          isOpen={true}
        />
      )}

      {isPageDragging && isEditMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/20 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-xl text-center">
            <Upload className="w-12 h-12 text-primary mx-auto mb-4" />
            <p className="text-lg font-medium text-gray-700 dark:text-gray-200">閲婃斁浠ヤ笂浼犵収鐗</p>
          </div>
        </div>
      )}
    </div>
  )
}