export type Priority = 'critical' | 'high' | 'medium' | 'low'

export interface PreloadTask {
  id: string
  url: string
  priority: Priority
  retryCount: number
  maxRetries: number
  status: 'pending' | 'loading' | 'loaded' | 'error'
  startTime?: number
  endTime?: number
  error?: Error
}

export interface NetworkInfo {
  effectiveType: '4g' | '3g' | '2g' | 'slow-2g' | 'unknown'
  downlink: number
  rtt: number
}

export interface PreloadConfig {
  maxConcurrent: number
  timeout: number
  retryCount: number
  batchSize: number
}

const PRIORITY_ORDER: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

const NETWORK_CONFIGS: Record<string, PreloadConfig> = {
  '4g': { maxConcurrent: 6, timeout: 10000, retryCount: 2, batchSize: 20 },
  '3g': { maxConcurrent: 3, timeout: 15000, retryCount: 1, batchSize: 10 },
  '2g': { maxConcurrent: 2, timeout: 20000, retryCount: 1, batchSize: 5 },
  'slow-2g': { maxConcurrent: 1, timeout: 30000, retryCount: 0, batchSize: 3 },
  'unknown': { maxConcurrent: 4, timeout: 10000, retryCount: 2, batchSize: 15 },
}

class PreloadManager {
  private queue: PreloadTask[] = []
  private loading: Set<string> = new Set()
  private loaded: Set<string> = new Set()
  private errors: Map<string, Error> = new Map()
  private config: PreloadConfig
  private networkInfo: NetworkInfo
  private listeners: Set<(progress: { loaded: number; total: number; errors: number }) => void> = new Set()
  private abortControllers: Map<string, AbortController> = new Map()

  constructor() {
    this.networkInfo = this.detectNetwork()
    this.config = NETWORK_CONFIGS[this.networkInfo.effectiveType] || NETWORK_CONFIGS['unknown']
  }

  private detectNetwork(): NetworkInfo {
    if (typeof navigator !== 'undefined' && 'connection' in navigator) {
      const connection = (navigator as Navigator & { connection: NetworkInfo }).connection
      return {
        effectiveType: connection.effectiveType || 'unknown',
        downlink: connection.downlink || 0,
        rtt: connection.rtt || 0,
      }
    }
    return {
      effectiveType: 'unknown',
      downlink: 0,
      rtt: 0,
    }
  }

  getNetworkInfo(): NetworkInfo {
    return this.networkInfo
  }

  getConfig(): PreloadConfig {
    return { ...this.config }
  }

  addTask(url: string, priority: Priority = 'medium', maxRetries?: number): string {
    if (this.loaded.has(url) || this.loading.has(url)) {
      return url
    }

    const existingTask = this.queue.find(t => t.url === url)
    if (existingTask) {
      if (PRIORITY_ORDER[priority] < PRIORITY_ORDER[existingTask.priority]) {
        existingTask.priority = priority
      }
      return existingTask.id
    }

    const task: PreloadTask = {
      id: `preload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      url,
      priority,
      retryCount: 0,
      maxRetries: maxRetries ?? this.config.retryCount,
      status: 'pending',
    }

    this.queue.push(task)
    this.sortQueue()
    this.processQueue()

    return task.id
  }

  addTasks(urls: string[], priority: Priority = 'medium'): string[] {
    return urls.map(url => this.addTask(url, priority))
  }

  private sortQueue(): void {
    this.queue.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
  }

  private async processQueue(): Promise<void> {
    while (this.loading.size < this.config.maxConcurrent && this.queue.length > 0) {
      const task = this.queue.shift()
      if (!task || this.loaded.has(task.url) || this.loading.has(task.url)) {
        continue
      }
      this.loadTask(task)
    }
  }

  private async loadTask(task: PreloadTask): Promise<void> {
    if (this.loading.has(task.url)) return

    this.loading.add(task.url)
    task.status = 'loading'
    task.startTime = performance.now()

    const controller = new AbortController()
    this.abortControllers.set(task.id, controller)

    try {
      await this.loadImage(task.url, controller.signal)
      
      task.status = 'loaded'
      task.endTime = performance.now()
      this.loaded.add(task.url)
      this.notifyProgress()
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        task.status = 'pending'
        this.queue.unshift(task)
      } else {
        task.error = error as Error
        task.retryCount++

        if (task.retryCount <= task.maxRetries) {
          task.status = 'pending'
          this.queue.push(task)
          this.sortQueue()
        } else {
          task.status = 'error'
          this.errors.set(task.url, error as Error)
        }
      }
    } finally {
      this.loading.delete(task.url)
      this.abortControllers.delete(task.id)
      this.processQueue()
    }
  }

  private loadImage(url: string, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      
      const timeoutId = setTimeout(() => {
        img.src = ''
        reject(new Error(`Preload timeout for ${url}`))
      }, this.config.timeout)

      const handleAbort = () => {
        clearTimeout(timeoutId)
        img.src = ''
        reject(new Error('AbortError'))
      }

      signal.addEventListener('abort', handleAbort)

      img.onload = () => {
        clearTimeout(timeoutId)
        signal.removeEventListener('abort', handleAbort)
        resolve()
      }

      img.onerror = () => {
        clearTimeout(timeoutId)
        signal.removeEventListener('abort', handleAbort)
        reject(new Error(`Failed to load ${url}`))
      }

      img.src = url
    })
  }

  private notifyProgress(): void {
    const progress = {
      loaded: this.loaded.size,
      total: this.loaded.size + this.queue.length + this.loading.size,
      errors: this.errors.size,
    }
    this.listeners.forEach(listener => listener(progress))
  }

  onProgress(listener: (progress: { loaded: number; total: number; errors: number }) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getProgress(): { loaded: number; total: number; errors: number } {
    return {
      loaded: this.loaded.size,
      total: this.loaded.size + this.queue.length + this.loading.size,
      errors: this.errors.size,
    }
  }

  isLoaded(url: string): boolean {
    return this.loaded.has(url)
  }

  isLoading(url: string): boolean {
    return this.loading.has(url)
  }

  hasError(url: string): boolean {
    return this.errors.has(url)
  }

  cancelTask(taskId: string): void {
    const controller = this.abortControllers.get(taskId)
    if (controller) {
      controller.abort()
    }
    const index = this.queue.findIndex(t => t.id === taskId)
    if (index !== -1) {
      this.queue.splice(index, 1)
    }
  }

  cancelAll(): void {
    this.abortControllers.forEach(controller => controller.abort())
    this.queue = []
  }

  clear(): void {
    this.cancelAll()
    this.loaded.clear()
    this.errors.clear()
    this.notifyProgress()
  }

  preloadCritical(urls: string[]): string[] {
    return this.addTasks(urls, 'critical')
  }

  preloadHigh(urls: string[]): string[] {
    return this.addTasks(urls, 'high')
  }

  preloadMedium(urls: string[]): string[] {
    return this.addTasks(urls, 'medium')
  }

  preloadLow(urls: string[]): string[] {
    return this.addTasks(urls, 'low')
  }
}

export const preloadManager = new PreloadManager()

export function getPreloadManager(): PreloadManager {
  return preloadManager
}
