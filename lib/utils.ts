import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

export function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000)
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

export function calculateGrowthMonths(photos: { date: Date | string }[]): number {
  if (!photos || photos.length === 0) return 0

  const dates = photos
    .map((p) => new Date(p.date))
    .filter((d) => !isNaN(d.getTime()))

  if (dates.length === 0) return 0

  const minDate = new Date(Math.min(...dates.map((d) => d.getTime())))
  const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())))

  const yearDiff = maxDate.getFullYear() - minDate.getFullYear()
  const monthDiff = maxDate.getMonth() - minDate.getMonth()

  return Math.max(0, yearDiff * 12 + monthDiff)
}

export function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    return (
      urlObj.hostname !== 'localhost' &&
      urlObj.hostname !== '127.0.0.1' &&
      !urlObj.hostname.match(/^192\.168\.\d+\.\d+$/) &&
      !urlObj.hostname.match(/^10\.\d+\.\d+\.\d+$/)
    )
  } catch {
    return false
  }
}
