'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'

interface LoadingState {
  isLoading: boolean
  message?: string
  progress?: number
}

interface LoadingIndicatorProps {
  state: LoadingState
  variant?: 'spinner' | 'skeleton' | 'progress'
  className?: string
}

export function LoadingIndicator({ 
  state, 
  variant = 'spinner',
  className = '' 
}: LoadingIndicatorProps) {
  if (!state.isLoading) return null

  if (variant === 'progress' && state.progress !== undefined) {
    return (
      <div className={`flex flex-col items-center gap-2 ${className}`}>
        <div className="w-48 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary transition-all duration-300 rounded-full"
            style={{ width: `${state.progress}%` }}
          />
        </div>
        {state.message && (
          <p className="text-sm text-gray-500 dark:text-gray-400">{state.message}</p>
        )}
      </div>
    )
  }

  if (variant === 'skeleton') {
    return (
      <div className={`animate-pulse ${className}`}>
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Loader2 className="w-4 h-4 animate-spin text-primary" />
      {state.message && (
        <span className="text-sm text-gray-500 dark:text-gray-400">{state.message}</span>
      )}
    </div>
  )
}

export function useLoadingState(initialLoading = false) {
  const [loadingState, setLoadingState] = useState<LoadingState>({
    isLoading: initialLoading,
  })

  const startLoading = (message?: string) => {
    setLoadingState({ isLoading: true, message })
  }

  const stopLoading = () => {
    setLoadingState({ isLoading: false })
  }

  const setProgress = (progress: number, message?: string) => {
    setLoadingState(prev => ({
      ...prev,
      progress,
      message,
    }))
  }

  return {
    loadingState,
    startLoading,
    stopLoading,
    setProgress,
    isLoading: loadingState.isLoading,
  }
}

interface RetryButtonProps {
  onRetry: () => void
  message?: string
  className?: string
}

export function RetryButton({ onRetry, message = '重试', className = '' }: RetryButtonProps) {
  const [isRetrying, setIsRetrying] = useState(false)

  const handleRetry = async () => {
    setIsRetrying(true)
    try {
      await onRetry()
    } finally {
      setIsRetrying(false)
    }
  }

  return (
    <button
      onClick={handleRetry}
      disabled={isRetrying}
      className={`px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 ${className}`}
    >
      {isRetrying && <Loader2 className="w-4 h-4 animate-spin" />}
      {message}
    </button>
  )
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

export function useErrorBoundary() {
  const [state, setState] = useState<ErrorBoundaryState>({
    hasError: false,
    error: null,
  })

  const catchError = (error: Error) => {
    setState({ hasError: true, error })
  }

  const clearError = () => {
    setState({ hasError: false, error: null })
  }

  const retry = async (fn: () => Promise<void>) => {
    clearError()
    try {
      await fn()
    } catch (error) {
      catchError(error instanceof Error ? error : new Error(String(error)))
    }
  }

  return {
    ...state,
    catchError,
    clearError,
    retry,
  }
}

interface AsyncBoundaryProps {
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
  loadingComponent?: React.ReactNode
  errorComponent?: React.ReactNode
  children: React.ReactNode
}

export function AsyncBoundary({
  isLoading,
  error,
  onRetry,
  loadingComponent,
  errorComponent,
  children,
}: AsyncBoundaryProps) {
  if (isLoading) {
    return loadingComponent || (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error) {
    return errorComponent || (
      <div className="flex flex-col items-center justify-center p-8 gap-4">
        <p className="text-red-500">{error.message}</p>
        {onRetry && <RetryButton onRetry={onRetry} />}
      </div>
    )
  }

  return <>{children}</>
}

export default {
  LoadingIndicator,
  useLoadingState,
  RetryButton,
  useErrorBoundary,
  AsyncBoundary,
}
