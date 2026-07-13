'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import Image from 'next/image'
import { usePhotoStore } from '@/lib/store'
import { generateGridPhotoIndices } from '@/lib/utils/gridPhotos'
import { useGridConfig } from '@/lib/hooks'
import type { CollagePhoto, GridCellIndex } from '@/types'

interface PhotoCollageBackgroundProps {
  photos: CollagePhoto[]
  refreshKey?: number
}

interface GridCell {
  id: number
  currentPhotoIndex: number
  nextPhotoIndex: number | null
  colSpan: number
  rowSpan: number
  startRow: number
  startCol: number
  isTransitioning: boolean
  isNextPhotoLoaded: boolean
}

const CAROUSEL_INTERVAL = 700
const TRANSITION_DURATION = 400
const CELLS_PER_CAROUSEL = 3
const STAGGER_DELAY = 200
const PRELOAD_COUNT = 20
const INITIAL_PRIORITY_COUNT = 30

export default function PhotoCollageBackground({ photos, refreshKey = 0 }: PhotoCollageBackgroundProps) {
  const { gridPhotoIndices, gridPhotoIndicesLoaded, setGridPhotoIndices } = usePhotoStore()
  const gridConfig = useGridConfig()
  const [gridCells, setGridCells] = useState<GridCell[]>([])
  const [carouselKey, setCarouselKey] = useState(0)
  const carouselPhotoIndicesRef = useRef<Set<number>>(new Set())
  const loadedPhotosRef = useRef<Set<string>>(new Set())
  const preloadedPhotosRef = useRef<Set<string>>(new Set())
  const prevConfigRef = useRef(gridConfig)

  const allPhotos = useMemo(() => {
    return photos.length > 0 ? photos : []
  }, [photos])

  const calculateCellPositions = useCallback((cells: Omit<GridCell, 'startRow' | 'startCol'>[]): GridCell[] => {
    const grid: (number | null)[][] = Array(gridConfig.rows)
      .fill(null)
      .map(() => Array(gridConfig.columns).fill(null))
    
    const cellsWithPositions: GridCell[] = []
    
    cells.forEach((cell) => {
      let placed = false
      
      for (let row = 0; row < gridConfig.rows && !placed; row++) {
        for (let col = 0; col < gridConfig.columns && !placed; col++) {
          if (grid[row][col] === null) {
            const canPlace = 
              row + cell.rowSpan <= gridConfig.rows &&
              col + cell.colSpan <= gridConfig.columns
            
            if (canPlace) {
              let spaceAvailable = true
              for (let r = row; r < row + cell.rowSpan && spaceAvailable; r++) {
                for (let c = col; c < col + cell.colSpan && spaceAvailable; c++) {
                  if (grid[r][c] !== null) {
                    spaceAvailable = false
                  }
                }
              }
              
              if (spaceAvailable) {
                for (let r = row; r < row + cell.rowSpan; r++) {
                  for (let c = col; c < col + cell.colSpan; c++) {
                    grid[r][c] = cell.id
                  }
                }
                cellsWithPositions.push({
                  ...cell,
                  startRow: row,
                  startCol: col,
                })
                placed = true
              }
            }
          }
        }
      }
    })
    
    return cellsWithPositions
  }, [gridConfig])

  const initializeGrid = useCallback(() => {
    if (allPhotos.length === 0) return

    let indices: GridCellIndex[]
    
    if (gridPhotoIndicesLoaded && gridPhotoIndices.length > 0) {
      indices = gridPhotoIndices
    } else {
      indices = generateGridPhotoIndices(allPhotos, gridConfig.columns, gridConfig.rows)
      setGridPhotoIndices(indices)
    }

    const cells: Omit<GridCell, 'startRow' | 'startCol'>[] = indices.map((idx, id) => ({
      id,
      currentPhotoIndex: idx.photoIndex,
      nextPhotoIndex: null,
      colSpan: idx.colSpan,
      rowSpan: idx.rowSpan,
      isTransitioning: false,
      isNextPhotoLoaded: false,
    }))

    const cellsWithPositions = calculateCellPositions(cells)
    setGridCells(cellsWithPositions)
    setCarouselKey(prev => prev + 1)
    carouselPhotoIndicesRef.current.clear()
    loadedPhotosRef.current.clear()
    preloadedPhotosRef.current.clear()
  }, [allPhotos, gridPhotoIndices, gridPhotoIndicesLoaded, setGridPhotoIndices, gridConfig, calculateCellPositions])

  useEffect(() => {
    if (prevConfigRef.current.columns !== gridConfig.columns || 
        prevConfigRef.current.rows !== gridConfig.rows) {
      const indices = generateGridPhotoIndices(allPhotos, gridConfig.columns, gridConfig.rows)
      setGridPhotoIndices(indices)
      prevConfigRef.current = gridConfig
    }
  }, [gridConfig, allPhotos, setGridPhotoIndices])

  useEffect(() => {
    initializeGrid()
  }, [initializeGrid, refreshKey])

  const getNextPhotoIndex = useCallback((): number => {
    if (allPhotos.length === 0) return 0
    
    const unvisitedIndices: number[] = []
    for (let i = 0; i < allPhotos.length; i++) {
      if (!carouselPhotoIndicesRef.current.has(i)) {
        unvisitedIndices.push(i)
      }
    }
    
    if (unvisitedIndices.length === 0) {
      carouselPhotoIndicesRef.current.clear()
      return Math.floor(Math.random() * allPhotos.length)
    }
    
    const selectedIndex = unvisitedIndices[Math.floor(Math.random() * unvisitedIndices.length)]
    carouselPhotoIndicesRef.current.add(selectedIndex)
    return selectedIndex
  }, [allPhotos])

  const handleNextPhotoLoad = useCallback((cellId: number, photoFilename: string) => {
    loadedPhotosRef.current.add(photoFilename)
    setGridCells(prev => {
      const cellIndex = prev.findIndex(c => c.id === cellId)
      if (cellIndex === -1) return prev
      
      const cell = prev[cellIndex]
      if (cell.nextPhotoIndex === null) return prev
      
      const nextPhoto = allPhotos[cell.nextPhotoIndex]
      if (nextPhoto && nextPhoto.filename === photoFilename) {
        const newCells = [...prev]
        newCells[cellIndex] = {
          ...cell,
          isNextPhotoLoaded: true,
          isTransitioning: true,
        }
        return newCells
      }
      return prev
    })
  }, [allPhotos])

  const updateCellWithNewPhoto = useCallback((
    cells: GridCell[],
    cellIndex: number,
    newPhotoIndex: number
  ): GridCell[] => {
    const newPhoto = allPhotos[newPhotoIndex]
    if (!newPhoto) return cells
    
    const cell = cells[cellIndex]
    const newColSpan = newPhoto.orientation === 'landscape' ? Math.min(2, gridConfig.columns) : 1
    
    if (newColSpan === cell.colSpan) {
      const newCells = [...cells]
      newCells[cellIndex] = {
        ...cell,
        nextPhotoIndex: newPhotoIndex,
        isTransitioning: false,
        isNextPhotoLoaded: false,
      }
      return newCells
    }
    
    const grid: (number | null)[][] = Array(gridConfig.rows)
      .fill(null)
      .map(() => Array(gridConfig.columns).fill(null))
    
    cells.forEach((c, idx) => {
      if (idx === cellIndex) return
      for (let r = c.startRow; r < c.startRow + c.rowSpan; r++) {
        for (let c2 = c.startCol; c2 < c.startCol + c.colSpan; c2++) {
          if (r < gridConfig.rows && c2 < gridConfig.columns) {
            grid[r][c2] = c.id
          }
        }
      }
    })
    
    const newCells = [...cells]
    
    if (newColSpan > cell.colSpan) {
      const neededCol = cell.startCol + 1
      if (neededCol < gridConfig.columns) {
        const neighborCellIndex = cells.findIndex(c => 
          c.startCol === neededCol && 
          c.startRow === cell.startRow &&
          c.colSpan === 1 &&
          c.rowSpan === cell.rowSpan
        )
        
        if (neighborCellIndex !== -1) {
          newCells[neighborCellIndex] = {
            ...cells[neighborCellIndex],
            nextPhotoIndex: newPhotoIndex,
            isTransitioning: false,
            isNextPhotoLoaded: false,
          }
        }
      }
    } else {
      const freedCol = cell.startCol + 1
      if (freedCol < gridConfig.columns) {
        const newCellId = Math.max(...cells.map(c => c.id)) + 1
        const freedCellPhotoIndex = getNextPhotoIndex()
        
        const newCell: GridCell = {
          id: newCellId,
          currentPhotoIndex: freedCellPhotoIndex,
          nextPhotoIndex: null,
          colSpan: 1,
          rowSpan: cell.rowSpan,
          startRow: cell.startRow,
          startCol: freedCol,
          isTransitioning: false,
          isNextPhotoLoaded: false,
        }
        
        newCells.push(newCell)
      }
    }
    
    newCells[cellIndex] = {
      ...cell,
      nextPhotoIndex: newPhotoIndex,
      colSpan: newColSpan,
      isTransitioning: false,
      isNextPhotoLoaded: false,
    }
    
    return calculateCellPositions(newCells.map(c => ({
      id: c.id,
      currentPhotoIndex: c.currentPhotoIndex,
      nextPhotoIndex: c.nextPhotoIndex,
      colSpan: c.colSpan,
      rowSpan: c.rowSpan,
      isTransitioning: c.isTransitioning,
      isNextPhotoLoaded: c.isNextPhotoLoaded,
    })))
  }, [allPhotos, gridConfig, calculateCellPositions, getNextPhotoIndex])

  useEffect(() => {
    if (allPhotos.length === 0 || gridCells.length === 0) return

    const interval = setInterval(() => {
      const numCellsToUpdate = Math.min(CELLS_PER_CAROUSEL, gridCells.length)
      const indicesToUpdate: number[] = []
      const availableIndices = [...Array(gridCells.length).keys()]
      
      for (let i = 0; i < numCellsToUpdate && availableIndices.length > 0; i++) {
        const randomIdx = Math.floor(Math.random() * availableIndices.length)
        indicesToUpdate.push(availableIndices[randomIdx])
        availableIndices.splice(randomIdx, 1)
      }
      
      if (indicesToUpdate.length === 0) return

      indicesToUpdate.forEach((cellIndex, staggerIndex) => {
        setTimeout(() => {
          setGridCells(prev => {
            const cell = prev[cellIndex]
            if (!cell) return prev
            
            const newPhotoIndex = getNextPhotoIndex()
            return updateCellWithNewPhoto(prev, cellIndex, newPhotoIndex)
          })
        }, staggerIndex * STAGGER_DELAY)
      })
    }, CAROUSEL_INTERVAL)

    return () => clearInterval(interval)
  }, [allPhotos, gridCells.length, carouselKey, getNextPhotoIndex, updateCellWithNewPhoto])

  useEffect(() => {
    const transitioningCells = gridCells.filter(c => c.isTransitioning && c.isNextPhotoLoaded)
    if (transitioningCells.length === 0) return

    const timers: NodeJS.Timeout[] = []
    
    transitioningCells.forEach(cell => {
      const timer = setTimeout(() => {
        setGridCells(prev => {
          const cellIndex = prev.findIndex(c => c.id === cell.id)
          if (cellIndex === -1) return prev
          
          const currentCell = prev[cellIndex]
          if (!currentCell.isTransitioning || currentCell.nextPhotoIndex === null) return prev
          
          const newCells = [...prev]
          newCells[cellIndex] = {
            ...currentCell,
            currentPhotoIndex: currentCell.nextPhotoIndex,
            nextPhotoIndex: null,
            isTransitioning: false,
            isNextPhotoLoaded: false,
          }
          return newCells
        })
      }, TRANSITION_DURATION)
      
      timers.push(timer)
    })

    return () => timers.forEach(t => clearTimeout(t))
  }, [gridCells])

  useEffect(() => {
    if (allPhotos.length === 0) return
    
    const photosToPreload = allPhotos.slice(0, PRELOAD_COUNT)
    photosToPreload.forEach(photo => {
      if (!preloadedPhotosRef.current.has(photo.filename)) {
        const img = new window.Image()
        img.src = `/photos/${photo.filename}`
        preloadedPhotosRef.current.add(photo.filename)
      }
    })
  }, [allPhotos])

  const getSpanStyle = (colSpan: number, rowSpan: number): React.CSSProperties => {
    const gap = gridConfig.gap
    const totalGap = gap * (gridConfig.rows - 1)
    const availableHeight = gridConfig.containerHeight - totalGap
    const rowHeight = availableHeight / gridConfig.rows
    return {
      gridColumn: `span ${colSpan} / span ${colSpan}`,
      gridRow: `span ${rowSpan} / span ${rowSpan}`,
      minHeight: `${rowHeight * rowSpan}px`,
    }
  }

  if (allPhotos.length === 0) {
    return (
      <div className="absolute inset-0 overflow-hidden rounded-xl bg-gray-100">
        <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/60 to-white/80 pointer-events-none" />
      </div>
    )
  }

  return (
    <div className="absolute inset-0 overflow-hidden rounded-xl">
      <div 
        className="grid h-full"
        style={{
          gap: `${gridConfig.gap}px`,
          gridTemplateColumns: `repeat(${gridConfig.columns}, 1fr)`,
          gridTemplateRows: `repeat(${gridConfig.rows}, 1fr)`,
          alignItems: 'stretch'
        }}
      >
        {gridCells.map((cell, index) => {
          const currentPhoto = allPhotos[cell.currentPhotoIndex]
          const nextPhoto = cell.nextPhotoIndex !== null ? allPhotos[cell.nextPhotoIndex] : null
          
          if (!currentPhoto) return null
          
          const isInitialLoad = index < INITIAL_PRIORITY_COUNT
          
          return (
            <div
              key={`cell-${cell.id}-${carouselKey}`}
              className="relative overflow-hidden rounded-lg bg-white"
              style={getSpanStyle(cell.colSpan, cell.rowSpan)}
            >
              <Image
                src={`/photos/${currentPhoto.filename}`}
                alt=""
                fill
                sizes={`${100 / gridConfig.columns}vw`}
                className="object-cover"
                priority={isInitialLoad}
                loading={isInitialLoad ? 'eager' : 'lazy'}
              />
              {cell.nextPhotoIndex !== null && nextPhoto && (
                <Image
                  src={`/photos/${nextPhoto.filename}`}
                  alt=""
                  fill
                  sizes={`${100 / gridConfig.columns}vw`}
                  className={`object-cover absolute inset-0 transition-opacity ease-in-out ${
                    cell.isNextPhotoLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{ transitionDuration: `${TRANSITION_DURATION}ms` }}
                  priority
                  loading="eager"
                  onLoad={() => handleNextPhotoLoad(cell.id, nextPhoto.filename)}
                />
              )}
            </div>
          )
        })}
      </div>
      <div className="absolute inset-0 bg-white/70 pointer-events-none" />
    </div>
  )
}
