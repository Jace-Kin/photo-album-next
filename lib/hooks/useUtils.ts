import { useState, useCallback, useRef, useEffect } from 'react'

export function useToggle(initialValue: boolean = false) {
  const [value, setValue] = useState(initialValue)
  
  const toggle = useCallback(() => setValue(v => !v), [])
  const setTrue = useCallback(() => setValue(true), [])
  const setFalse = useCallback(() => setValue(false), [])
  
  return [value, toggle, setTrue, setFalse] as const
}

export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value)
  
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  
  return debouncedValue
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue
    
    try {
      const item = window.localStorage.getItem(key)
      return item ? JSON.parse(item) : initialValue
    } catch {
      return initialValue
    }
  })
  
  const setValue = useCallback((value: T | ((prev: T) => T)) => {
    setStoredValue(prev => {
      const valueToStore = value instanceof Function ? value(prev) : value
      
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(key, JSON.stringify(valueToStore))
        } catch (error) {
          console.warn(`Error saving to localStorage:`, error)
        }
      }
      
      return valueToStore
    })
  }, [key])
  
  return [storedValue, setValue]
}

export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined)
  
  useEffect(() => {
    ref.current = value
  }, [value])
  
  return ref.current
}

export function useDelayedValue<T>(value: T, delay: number): T | undefined {
  const [delayedValue, setDelayedValue] = useState<T | undefined>(undefined)
  const isFirstRender = useRef(true)
  
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      setDelayedValue(value)
      return
    }
    
    const timer = setTimeout(() => setDelayedValue(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  
  return delayedValue
}

export function useAsync<T, E = Error>(
  asyncFunction: () => Promise<T>,
  immediate: boolean = true
) {
  const [state, setState] = useState<{
    loading: boolean
    data: T | null
    error: E | null
  }>({
    loading: immediate,
    data: null,
    error: null,
  })
  
  const mounted = useRef(true)
  
  useEffect(() => {
    return () => {
      mounted.current = false
    }
  }, [])
  
  const execute = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true, error: null }))
    
    try {
      const data = await asyncFunction()
      if (mounted.current) {
        setState({ loading: false, data, error: null })
      }
      return data
    } catch (error) {
      if (mounted.current) {
        setState({ loading: false, data: null, error: error as E })
      }
      throw error
    }
  }, [asyncFunction])
  
  useEffect(() => {
    if (immediate) {
      execute()
    }
  }, [immediate, execute])
  
  return { ...state, execute }
}

export function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback)
  
  useEffect(() => {
    savedCallback.current = callback
  }, [callback])
  
  useEffect(() => {
    if (delay === null) return
    
    const id = setInterval(() => savedCallback.current(), delay)
    return () => clearInterval(id)
  }, [delay])
}

export function useTimeout(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback)
  
  useEffect(() => {
    savedCallback.current = callback
  }, [callback])
  
  useEffect(() => {
    if (delay === null) return
    
    const id = setTimeout(() => savedCallback.current(), delay)
    return () => clearTimeout(id)
  }, [delay])
}

export function useFirstRender(): boolean {
  const isFirstRender = useRef(true)
  
  if (isFirstRender.current) {
    isFirstRender.current = false
    return true
  }
  
  return false
}

export function useForceUpdate() {
  const [, setTick] = useState(0)
  return useCallback(() => setTick(tick => tick + 1), [])
}
