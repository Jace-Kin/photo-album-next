import { useQuery, useMutation, useQueryClient, type UseQueryOptions, type UseMutationOptions, type QueryKey } from '@tanstack/react-query'
import { useCallback, useRef } from 'react'

export interface ApiResponse<T> {
  data: T
  success: boolean
  error?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export interface QueryConfig<TData, TError = Error> extends Omit<UseQueryOptions<TData, TError, TData>, 'queryKey' | 'queryFn'> {
  enabled?: boolean
  refetchOnMount?: boolean
  refetchOnWindowFocus?: boolean
  staleTime?: number
  gcTime?: number
}

export interface MutationConfig<TData, TVariables, TError = Error> extends Omit<UseMutationOptions<TData, TError, TVariables>, 'mutationFn'> {
  onSuccess?: (data: TData, variables: TVariables) => void
  onError?: (error: TError, variables: TVariables) => void
}

export function createQueryKeys<T extends string>(scope: T) {
  return {
    all: [scope] as const,
    lists: () => [scope, 'list'] as const,
    list: (filters: Record<string, unknown>) => [scope, 'list', filters] as const,
    details: () => [scope, 'detail'] as const,
    detail: (id: string) => [scope, 'detail', id] as const,
    infinite: () => [scope, 'infinite'] as const,
  }
}

export const photoKeys = createQueryKeys('photos')
export const albumKeys = createQueryKeys('albums')
export const settingsKeys = createQueryKeys('settings')

export function useTypedQuery<TData, TError = Error>(
  queryKey: QueryKey,
  queryFn: () => Promise<TData>,
  config?: QueryConfig<TData, TError>
) {
  return useQuery({
    queryKey,
    queryFn,
    ...config,
  })
}

export function useTypedMutation<TData, TVariables, TError = Error>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  config?: MutationConfig<TData, TVariables, TError>
) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn,
    ...config,
    onSuccess: (data, variables, context) => {
      config?.onSuccess?.(data, variables)
      queryClient.invalidateQueries()
    },
    onError: (error, variables, context) => {
      config?.onError?.(error, variables)
    },
  })
}

export function useOptimisticMutation<TData, TVariables, TError = Error>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  options: {
    queryKey: QueryKey
    onMutate: (variables: TVariables) => TData | Promise<TData>
    onError?: (error: TError, variables: TVariables) => void
    onSuccess?: (data: TData, variables: TVariables) => void
  }
) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey })
      const previousData = queryClient.getQueryData(options.queryKey)
      const optimisticData = await options.onMutate(variables)
      queryClient.setQueryData(options.queryKey, optimisticData)
      return { previousData }
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(options.queryKey, context?.previousData)
      options.onError?.(error as TError, variables)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: options.queryKey })
    },
    onSuccess: options.onSuccess,
  })
}

export function usePrefetch<TData>() {
  const queryClient = useQueryClient()
  
  const prefetch = useCallback(
    (queryKey: QueryKey, queryFn: () => Promise<TData>, config?: QueryConfig<TData>) => {
      return queryClient.prefetchQuery({
        queryKey,
        queryFn,
        ...config,
      })
    },
    [queryClient]
  )
  
  return prefetch
}

export function useInvalidateQueries() {
  const queryClient = useQueryClient()
  
  return useCallback(
    (queryKey?: QueryKey) => {
      if (queryKey) {
        queryClient.invalidateQueries({ queryKey })
      } else {
        queryClient.invalidateQueries()
      }
    },
    [queryClient]
  )
}

export function useQueryState<T>(queryKey: QueryKey) {
  const queryClient = useQueryClient()
  
  const getData = useCallback(() => {
    return queryClient.getQueryData<T>(queryKey)
  }, [queryClient, queryKey])
  
  const setData = useCallback(
    (data: T | ((old: T | undefined) => T)) => {
      queryClient.setQueryData(queryKey, data)
    },
    [queryClient, queryKey]
  )
  
  return { getData, setData }
}

export function useDebouncedQuery<TData, TError = Error>(
  queryKey: QueryKey,
  queryFn: () => Promise<TData>,
  debounceMs: number = 300,
  config?: QueryConfig<TData, TError>
) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  return useQuery({
    queryKey,
    queryFn: async () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      
      return new Promise<TData>((resolve, reject) => {
        timeoutRef.current = setTimeout(async () => {
          try {
            const data = await queryFn()
            resolve(data)
          } catch (error) {
            reject(error)
          }
        }, debounceMs)
      })
    },
    ...config,
  })
}
