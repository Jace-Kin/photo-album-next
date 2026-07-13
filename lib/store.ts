import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Photo } from '@/types'

interface CollagePhoto {
  path: string
  filename: string
  lastModified: number
  width: number
  height: number
  orientation: 'landscape' | 'portrait' | 'square'
}

interface GridCellIndex {
  photoIndex: number
  colSpan: number
  rowSpan: number
}

interface PhotoStore {
  // Theme
  theme: 'light' | 'dark'
  themeSource: 'system' | 'user'
  setTheme: (theme: 'light' | 'dark') => void
  setThemeFromSystem: (theme: 'light' | 'dark') => void
  toggleTheme: () => void

  // Navigation
  isWelcomePage: boolean
  setIsWelcomePage: (value: boolean) => void
  isGalleryVisible: boolean
  setIsGalleryVisible: (value: boolean) => void

  // Auto play
  isAutoPlaying: boolean
  setIsAutoPlaying: (value: boolean) => void
  toggleAutoPlay: () => void

  // Edit mode
  isEditMode: boolean
  setIsEditMode: (value: boolean) => void
  toggleEditMode: () => void

  // Current photo
  currentPhotoIndex: number
  setCurrentPhotoIndex: (index: number) => void

  // Selection
  selectedPhotos: string[]
  setSelectedPhotos: (ids: string[]) => void

  // Panels
  showFilterPanel: boolean
  setShowFilterPanel: (show: boolean) => void
  showExportPanel: boolean
  setShowExportPanel: (show: boolean) => void

  // Unsaved changes tracking
  hasUnsavedChanges: boolean
  originalPhotos: Photo[] | null
  setOriginalPhotos: (photos: Photo[]) => void
  markAsChanged: () => void
  clearChanges: () => void

  // Photos
  photos: Photo[]
  photosLoading: boolean
  photosLoaded: boolean
  setPhotos: (photos: Photo[]) => void
  setPhotosLoading: (loading: boolean) => void
  clearPhotosCache: () => void

  // Collage
  collagePhotos: CollagePhoto[]
  collagePhotosLoaded: boolean
  setCollagePhotos: (photos: CollagePhoto[]) => void

  // Grid
  gridPhotoIndices: GridCellIndex[]
  gridPhotoIndicesLoaded: boolean
  setGridPhotoIndices: (indices: GridCellIndex[]) => void

  // Welcome
  welcomePageReady: boolean
  setWelcomePageReady: (ready: boolean) => void

  // Actions
  enterGallery: () => void
  exitGallery: () => void
  toggleGallery: () => void
}

export const usePhotoStore = create<PhotoStore>()(
  persist(
    (set, get) => ({
      // Theme
      theme: 'light',
      themeSource: 'user',
      setTheme: (theme) => set({ theme, themeSource: 'user' }),
      setThemeFromSystem: (theme) => set({ theme, themeSource: 'system' }),
      toggleTheme: () => {
        const { theme } = get()
        set({ theme: theme === 'light' ? 'dark' : 'light' })
      },

      // Navigation
      isWelcomePage: true,
      setIsWelcomePage: (value) => set({ isWelcomePage: value }),
      isGalleryVisible: false,
      setIsGalleryVisible: (value) => set({ isGalleryVisible: value }),

      // Auto play
      isAutoPlaying: false,
      setIsAutoPlaying: (value) => set({ isAutoPlaying: value }),
      toggleAutoPlay: () => {
        const { isAutoPlaying } = get()
        set({ isAutoPlaying: !isAutoPlaying })
      },

      // Edit mode
      isEditMode: false,
      setIsEditMode: (value) => set({ isEditMode: value }),
      toggleEditMode: () => {
        const { isEditMode } = get()
        set({ isEditMode: !isEditMode })
      },

      // Current photo
      currentPhotoIndex: 0,
      setCurrentPhotoIndex: (index) => set({ currentPhotoIndex: index }),

      // Selection
      selectedPhotos: [],
      setSelectedPhotos: (ids) => set({ selectedPhotos: ids }),

      // Panels
      showFilterPanel: false,
      setShowFilterPanel: (show) => set({ showFilterPanel: show }),
      showExportPanel: false,
      setShowExportPanel: (show) => set({ showExportPanel: show }),

      // Unsaved changes
      hasUnsavedChanges: false,
      originalPhotos: null,
      setOriginalPhotos: (photos) => set({ originalPhotos: photos, hasUnsavedChanges: false }),
      markAsChanged: () => set({ hasUnsavedChanges: true }),
      clearChanges: () => set({ hasUnsavedChanges: false, originalPhotos: null }),

      // Photos
      photos: [],
      photosLoading: false,
      photosLoaded: false,
      setPhotos: (photos) => set({ photos, photosLoading: false, photosLoaded: true }),
      setPhotosLoading: (loading) => set({ photosLoading: loading }),
      clearPhotosCache: () => set({ photos: [], photosLoaded: false, photosLoading: false }),

      // Collage
      collagePhotos: [],
      collagePhotosLoaded: false,
      setCollagePhotos: (photos) => set({ collagePhotos: photos, collagePhotosLoaded: true }),

      // Grid
      gridPhotoIndices: [],
      gridPhotoIndicesLoaded: false,
      setGridPhotoIndices: (indices) => set({ gridPhotoIndices: indices, gridPhotoIndicesLoaded: true }),

      // Welcome
      welcomePageReady: false,
      setWelcomePageReady: (ready) => set({ welcomePageReady: ready }),

      // Actions
      enterGallery: () => set({ isWelcomePage: false, isGalleryVisible: true }),
      exitGallery: () => set({ isWelcomePage: true, isGalleryVisible: false }),
      toggleGallery: () => {
        const { isWelcomePage } = get()
        set({ isWelcomePage: !isWelcomePage })
      },
    }),
    {
      name: 'photo-album-store',
      partialize: (state) => ({
        theme: state.theme,
        themeSource: state.themeSource,
        isEditMode: state.isEditMode,
        isAutoPlaying: state.isAutoPlaying,
        showFilterPanel: state.showFilterPanel,
        showExportPanel: state.showExportPanel,
        hasUnsavedChanges: state.hasUnsavedChanges,
      }),
    }
  )
)