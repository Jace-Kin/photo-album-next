import { z } from 'zod'

import { useSearchParams, usePathname, useRouter } from 'next/navigation'

import { useCallback, useMemo } from 'react'



export const SortTypeSchema = z.enum(['newest', 'oldest', 'name-asc', 'name-desc'])

export type SortType = z.infer<typeof SortTypeSchema>



export const GalleryFilterSchema = z.object({

  sort: SortTypeSchema.optional().default('newest'),

  search: z.string().optional(),

  tags: z.array(z.string()).optional(),

  dateStart: z.string().optional(),

  dateEnd: z.string().optional(),

})



export type GalleryFilter = z.infer<typeof GalleryFilterSchema>



export const PhotoEditSchema = z.object({

  id: z.string(),

  filename: z.string().min(1, '文件名不能为空'),

  description: z.string().optional(),

  date: z.string().optional(),

  tags: z.array(z.object({

    id: z.string(),

    name: z.string(),

  })).optional(),

  isCover: z.boolean().optional(),

})



export type PhotoEdit = z.infer<typeof PhotoEditSchema>



export const UploadSchema = z.object({

  files: z.array(z.instanceof(File)).min(1, '至少需要选择一个文件'),

  albumId: z.string().optional(),

})



export type Upload = z.infer<typeof UploadSchema>



export function parseSearchParams<T extends z.ZodTypeAny>(

  searchParams: URLSearchParams,

  schema: T

): z.infer<T> {

  const params: Record<string, unknown> = {}

  

  searchParams.forEach((value, key) => {

    if (params[key]) {

      if (Array.isArray(params[key])) {

        params[key] = [...(params[key] as unknown[]), value]

      } else {

        params[key] = [params[key], value]

      }

    } else {

      params[key] = value

    }

  })

  

  return schema.parse(params)

}



export function stringifySearchParams(

  params: Record<string, unknown>,

  schema?: z.ZodTypeAny

): string {

  const validated = schema ? schema.parse(params) : params

  const searchParams = new URLSearchParams()

  

  Object.entries(validated as Record<string, unknown>).forEach(([key, value]) => {

    if (value === undefined || value === null || value === '') return

    

    if (Array.isArray(value)) {

      value.forEach(v => searchParams.append(key, String(v)))

    } else {

      searchParams.set(key, String(value))

    }

  })

  

  const result = searchParams.toString()

  return result ? `?${result}` : ''

}



export function useTypedSearchParams<T extends z.ZodObject<z.ZodRawShape>>(

  schema: T,

  options?: { debounceMs?: number }

): [z.infer<T>, (params: Partial<z.infer<T>>) => void] {

  type FormValues = z.infer<T>

  

  const searchParams = useSearchParams()

  const pathname = usePathname()

  const router = useRouter()

  

  const currentParams = useMemo(() => {

    try {

      return parseSearchParams(searchParams, schema)

    } catch {

      return schema.parse({})

    }

  }, [searchParams, schema])

  

  const setParams = useCallback(

    (newParams: Partial<FormValues>) => {

      const merged = { ...currentParams, ...newParams } as FormValues

      const cleaned = Object.fromEntries(

        Object.entries(merged as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== '' && v !== null)

      )

      

      const queryString = stringifySearchParams(cleaned)

      router.push(`${pathname}${queryString}`, { scroll: false })

    },

    [currentParams, pathname, router]

  )

  

  return [currentParams, setParams]

}



export function useGalleryFilter(): [GalleryFilter, (filter: Partial<GalleryFilter>) => void] {

  return useTypedSearchParams(GalleryFilterSchema)

}



export function validateFormData<T extends z.ZodTypeAny>(

  formData: FormData,

  schema: T

): { success: true; data: z.infer<T> } | { success: false; errors: z.ZodError } {

  const data: Record<string, unknown> = {}

  

  formData.forEach((value, key) => {

    if (data[key]) {

      if (Array.isArray(data[key])) {

        data[key] = [...(data[key] as unknown[]), value]

      } else {

        data[key] = [data[key], value]

      }

    } else {

      data[key] = value

    }

  })

  

  const result = schema.safeParse(data)

  

  if (result.success) {

    return { success: true, data: result.data }

  } else {

    return { success: false, errors: result.error }

  }

}



export function createFilterFromUrl(url: string): GalleryFilter {

  const { searchParams } = new URL(url, 'http://localhost')

  return parseSearchParams(searchParams, GalleryFilterSchema)

}



export function createUrlFromFilter(filter: GalleryFilter): string {

  const queryString = stringifySearchParams(filter as Record<string, unknown>, GalleryFilterSchema)

  return `/gallery${queryString}`

}



export const DEFAULT_FILTER: GalleryFilter = {

  sort: 'newest',

}



export function resetFilter(): GalleryFilter {

  return DEFAULT_FILTER

}



export function hasActiveFilter(filter: GalleryFilter): boolean {

  return (

    filter.sort !== 'newest' ||

    !!filter.search ||

    !!filter.tags?.length ||

    !!filter.dateStart ||

    !!filter.dateEnd

  )

}

