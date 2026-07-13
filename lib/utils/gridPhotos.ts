import type { CollagePhoto, GridCellIndex } from '@/types'

export function generateGridPhotoIndices(
  photos: CollagePhoto[], 
  columns: number = 10, 
  rows: number = 4
): GridCellIndex[] {
  if (photos.length === 0) return []

  const indices: GridCellIndex[] = []
  const occupiedCells = new Set<string>()

  const isCellOccupied = (col: number, row: number) => occupiedCells.has(`${col}-${row}`)
  const markOccupied = (col: number, row: number, colSpan: number, rowSpan: number) => {
    for (let c = col; c < col + colSpan; c++) {
      for (let r = row; r < row + rowSpan; r++) {
        occupiedCells.add(`${c}-${r}`)
      }
    }
  }

  const canPlaceCell = (col: number, row: number, colSpan: number, rowSpan: number): boolean => {
    if (col + colSpan > columns) return false
    if (row + rowSpan > rows) return false
    for (let c = col; c < col + colSpan; c++) {
      for (let r = row; r < row + rowSpan; r++) {
        if (isCellOccupied(c, r)) return false
      }
    }
    return true
  }

  const getCellSize = (photo: CollagePhoto): { colSpan: number; rowSpan: number } => {
    if (photo.orientation === 'landscape') {
      return { colSpan: Math.min(2, columns), rowSpan: 1 }
    } else if (photo.orientation === 'portrait') {
      return { colSpan: 1, rowSpan: 1 }
    }
    return { colSpan: 1, rowSpan: 1 }
  }

  const photoIndices = Array.from({ length: photos.length }, (_, i) => i)
  for (let i = photoIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [photoIndices[i], photoIndices[j]] = [photoIndices[j], photoIndices[i]]
  }

  let photoIndex = 0
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      if (isCellOccupied(col, row)) continue

      const photo = photos[photoIndices[photoIndex % photos.length]]
      const { colSpan, rowSpan } = getCellSize(photo)

      if (canPlaceCell(col, row, colSpan, rowSpan)) {
        indices.push({
          photoIndex: photoIndices[photoIndex % photos.length],
          colSpan,
          rowSpan,
        })
        markOccupied(col, row, colSpan, rowSpan)
        photoIndex++
      } else {
        indices.push({
          photoIndex: photoIndices[photoIndex % photos.length],
          colSpan: 1,
          rowSpan: 1,
        })
        markOccupied(col, row, 1, 1)
        photoIndex++
      }
    }
  }

  return indices
}

export function getInitialGridPhotoIndices(photos: CollagePhoto[], columns?: number, rows?: number): number[] {
  const indices = generateGridPhotoIndices(photos, columns, rows)
  return [...new Set(indices.map(i => i.photoIndex))]
}
