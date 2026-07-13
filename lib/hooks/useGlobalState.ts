'use client'

import { useState, useCallback, useSyncExternalStore } from 'react'

interface GlobalStateStore<T> {
  get: () => T
  set: (value: T | ((prev: T) => T)) => void
  subscribe: (callback: () => void) => () => void
}

const stores = new Map<string, GlobalStateStore<unknown>>()
const serverSnapshots = new Map<string, unknown>()

function createStore<T>(key: string, initialValue: T): GlobalStateStore<T> {
  let value = initialValue
  const subscribers = new Set<() => void>()

  return {
    get: () => value,
    set: (newValue: T | ((prev: T) => T)) => {
      value = typeof newValue === 'function' 
        ? (newValue as (prev: T) => T)(value) 
        : newValue
      subscribers.forEach(callback => callback())
    },
    subscribe: (callback: () => void) => {
      subscribers.add(callback)
      return () => subscribers.delete(callback)
    }
  }
}

function getOrCreateStore<T>(key: string, initialValue: T): GlobalStateStore<T> {
  if (!stores.has(key)) {
    const store = createStore(key, initialValue)
    stores.set(key, store as GlobalStateStore<unknown>)
    if (typeof window === 'undefined' && !serverSnapshots.has(key)) {
      serverSnapshots.set(key, initialValue)
    }
    return store
  }
  return stores.get(key) as GlobalStateStore<T>
}

export function useGlobalState<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const store = getOrCreateStore<T>(key, initialValue)
  
  const getSnapshot = useCallback(() => store.get(), [store])
  const getServerSnapshot = useCallback(() => {
    return (serverSnapshots.get(key) ?? initialValue) as T
  }, [key, initialValue])
  
  const state = useSyncExternalStore(
    store.subscribe,
    getSnapshot,
    getServerSnapshot
  )
  
  const setState = useCallback((value: T | ((prev: T) => T)) => {
    store.set(value)
  }, [store])
  
  return [state, setState]
}

export function createGlobalState<T>(key: string, initialValue: T) {
  return {
    useValue: () => useGlobalState<T>(key, initialValue),
    getValue: () => {
      const store = stores.get(key)
      return store ? (store.get() as T) : initialValue
    },
    setValue: (value: T | ((prev: T) => T)) => {
      const store = getOrCreateStore<T>(key, initialValue)
      store.set(value)
    },
    reset: () => {
      const store = getOrCreateStore<T>(key, initialValue)
      store.set(initialValue)
    }
  }
}

export function useGlobalStateWithDeps<T, D extends readonly unknown[]>(
  key: string,
  initialValue: T,
  deps: D
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useGlobalState(key, initialValue)
  
  const prevDepsRef = useState(deps)[0]
  const depsChanged = deps.some((dep, i) => dep !== prevDepsRef[i])
  
  if (depsChanged) {
    setState(initialValue)
  }
  
  return [state, setState]
}

export function getGlobalState<T>(key: string): T | undefined {
  const store = stores.get(key)
  return store ? (store.get() as T) : undefined
}

export function setGlobalState<T>(key: string, value: T): void {
  const store = stores.get(key)
  if (store) {
    store.set(value)
  }
}

export function resetGlobalState(key: string): void {
  stores.delete(key)
  serverSnapshots.delete(key)
}

export function resetAllGlobalStates(): void {
  stores.clear()
  serverSnapshots.clear()
}
