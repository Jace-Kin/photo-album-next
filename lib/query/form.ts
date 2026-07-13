import { z } from 'zod'
import { useState, useCallback, useRef } from 'react'

export interface FormState<T extends Record<string, unknown>> {
  values: T
  errors: Partial<Record<keyof T, string>>
  isSubmitting: boolean
  isValid: boolean
  isDirty: boolean
}

export interface FormConfig<T extends z.ZodObject<z.ZodRawShape>> {
  schema: T
  initialValues: z.infer<T>
  onSubmit: (values: z.infer<T>) => Promise<void> | void
  validateOnChange?: boolean
  validateOnBlur?: boolean
}

export function useForm<T extends z.ZodObject<z.ZodRawShape>>(config: FormConfig<T>) {
  type FormValues = z.infer<T>
  
  const [state, setState] = useState<FormState<FormValues>>({
    values: config.initialValues,
    errors: {},
    isSubmitting: false,
    isValid: true,
    isDirty: false,
  })
  
  const initialValuesRef = useRef(config.initialValues)
  
  const validate = useCallback(
    (values: FormValues): Partial<Record<keyof FormValues, string>> => {
      const result = config.schema.safeParse(values)
      
      if (result.success) {
        return {}
      }
      
      const errors: Partial<Record<keyof FormValues, string>> = {}
      
      result.error.issues.forEach((issue) => {
        const path = issue.path[0] as keyof FormValues
        errors[path] = issue.message
      })
      
      return errors
    },
    [config.schema]
  )
  
  const setValue = useCallback(
    <K extends keyof FormValues>(field: K, value: FormValues[K]) => {
      setState((prev) => {
        const newValues = { ...prev.values, [field]: value }
        const errors = config.validateOnChange ? validate(newValues) : prev.errors
        
        return {
          ...prev,
          values: newValues,
          errors,
          isValid: Object.keys(errors).length === 0,
          isDirty: JSON.stringify(newValues) !== JSON.stringify(initialValuesRef.current),
        }
      })
    },
    [config.validateOnChange, validate]
  )
  
  const setValues = useCallback(
    (values: Partial<FormValues>) => {
      setState((prev) => {
        const newValues = { ...prev.values, ...values }
        const errors = config.validateOnChange ? validate(newValues) : prev.errors
        
        return {
          ...prev,
          values: newValues,
          errors,
          isValid: Object.keys(errors).length === 0,
          isDirty: JSON.stringify(newValues) !== JSON.stringify(initialValuesRef.current),
        }
      })
    },
    [config.validateOnChange, validate]
  )
  
  const setFieldError = useCallback(
    (field: keyof FormValues, error: string | undefined) => {
      setState((prev) => {
        const newErrors = { ...prev.errors } as Partial<Record<keyof FormValues, string>>
        if (error) {
          newErrors[field] = error
        } else {
          delete newErrors[field]
        }
        
        return {
          ...prev,
          errors: newErrors,
          isValid: Object.keys(newErrors).length === 0,
        }
      })
    },
    []
  )
  
  const clearErrors = useCallback(() => {
    setState((prev) => ({
      ...prev,
      errors: {},
      isValid: true,
    }))
  }, [])
  
  const reset = useCallback(() => {
    setState({
      values: initialValuesRef.current,
      errors: {},
      isSubmitting: false,
      isValid: true,
      isDirty: false,
    })
  }, [])
  
  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault()
      
      const errors = validate(state.values)
      
      if (Object.keys(errors).length > 0) {
        setState((prev) => ({
          ...prev,
          errors,
          isValid: false,
        }))
        return
      }
      
      setState((prev) => ({
        ...prev,
        isSubmitting: true,
      }))
      
      try {
        await config.onSubmit(state.values)
        setState((prev) => ({
          ...prev,
          isSubmitting: false,
          isDirty: false,
        }))
        initialValuesRef.current = state.values
      } catch (error) {
        setState((prev) => ({
          ...prev,
          isSubmitting: false,
        }))
        throw error
      }
    },
    [config, state.values, validate]
  )
  
  const handleBlur = useCallback(
    (field: keyof FormValues) => {
      if (config.validateOnBlur) {
        const errors = validate(state.values)
        const newErrors = { ...state.errors } as Partial<Record<keyof FormValues, string>>
        if (errors[field]) {
          newErrors[field] = errors[field]
        }
        setState((prev) => ({
          ...prev,
          errors: newErrors,
        }))
      }
    },
    [config.validateOnBlur, state.values, state.errors, validate]
  )
  
  const getFieldProps = useCallback(
    <K extends keyof FormValues>(field: K) => ({
      value: String(state.values[field] ?? ''),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setValue(field, e.target.value as FormValues[K])
      },
      onBlur: () => handleBlur(field),
      error: state.errors[field],
    }),
    [state.values, state.errors, setValue, handleBlur]
  )
  
  return {
    ...state,
    setValue,
    setValues,
    setFieldError,
    clearErrors,
    reset,
    handleSubmit,
    handleBlur,
    getFieldProps,
  }
}

export function createFormSubmit<T extends z.ZodTypeAny>(
  schema: T,
  onSubmit: (values: z.infer<T>) => Promise<void> | void
) {
  return async (formData: unknown): Promise<{ success: boolean; errors?: z.ZodError }> => {
    const result = schema.safeParse(formData)
    
    if (!result.success) {
      return { success: false, errors: result.error }
    }
    
    await onSubmit(result.data)
    return { success: true }
  }
}

export type FormErrors<T> = Partial<Record<keyof T, string>>

export function formatZodErrors<T extends Record<string, unknown>>(
  error: z.ZodError
): FormErrors<T> {
  const errors: FormErrors<T> = {}
  
  error.issues.forEach((issue) => {
    const path = issue.path[0] as keyof T
    if (!errors[path]) {
      errors[path] = issue.message
    }
  })
  
  return errors
}
