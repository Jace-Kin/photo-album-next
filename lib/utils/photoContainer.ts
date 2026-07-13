export interface ContainerConfig {
  aspectRatio: number
  maxWidth: string
  maxHeight: string
  style: React.CSSProperties
}

export function calculateContainerConfig(width: number, height: number): ContainerConfig {
  const aspectRatio = width / height
  
  if (typeof window === 'undefined') {
    return {
      aspectRatio,
      maxWidth: '90vw',
      maxHeight: '90vh',
      style: {
        aspectRatio: `${width} / ${height}`,
        maxWidth: '90vw',
        maxHeight: '90vh',
      }
    }
  }
  
  const maxContainerWidth = window.innerWidth * 0.9
  const maxContainerHeight = window.innerHeight * 0.9
  
  let containerWidth: number
  let containerHeight: number
  
  if (aspectRatio > maxContainerWidth / maxContainerHeight) {
    containerWidth = maxContainerWidth
    containerHeight = maxContainerWidth / aspectRatio
  } else {
    containerHeight = maxContainerHeight
    containerWidth = maxContainerHeight * aspectRatio
  }
  
  return {
    aspectRatio,
    maxWidth: `${containerWidth}px`,
    maxHeight: `${containerHeight}px`,
    style: {
      aspectRatio: `${width} / ${height}`,
      maxWidth: `${containerWidth}px`,
      maxHeight: `${containerHeight}px`,
      width: 'auto',
      height: 'auto',
    }
  }
}

export function getContainerStyle(config: ContainerConfig): string {
  return `${config.maxWidth} ${config.maxHeight}`
}

export function getAspectRatioLabel(width: number, height: number): string {
  const aspectRatio = width / height
  
  if (aspectRatio > 2) return 'ultra-wide'
  if (aspectRatio > 1.5) return 'wide'
  if (aspectRatio > 1.2) return 'landscape'
  if (aspectRatio > 0.9) return 'square'
  if (aspectRatio > 0.75) return 'portrait'
  if (aspectRatio > 0.5) return 'tall'
  return 'ultra-tall'
}

export const containerConfigs = {
  default: {
    aspectRatio: 1,
    maxWidth: '90vw',
    maxHeight: '90vh',
    style: {
      aspectRatio: '1 / 1',
      maxWidth: '90vw',
      maxHeight: '90vh',
    }
  }
}
