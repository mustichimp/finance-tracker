import { useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation } from 'react-router'
import { errorMessage } from '../../lib/forms'
import type { Subcategory, SubcategoryId } from '../../types/domain'

export type Errors<K extends string> = Partial<Record<K, string | null>>

/** State shared by every entry form: values, errors, saving and the saved message. */
export function useEntryForm<T extends Record<string, string>>(
  initial: T,
  options: readonly Subcategory[],
) {
  // Preselect a just-created subcategory, or the only one there is.
  const created = (useLocation().state as { subcategoryId?: SubcategoryId } | null)?.subcategoryId
  const [values, setValues] = useState<T & { subcategoryId: string }>(() => ({
    ...initial,
    subcategoryId: created ?? (options.length === 1 ? (options[0]?.id ?? '') : ''),
  }))
  const [errors, setErrors] = useState<Errors<Extract<keyof T, string> | 'subcategoryId'>>({})
  const [saved, setSaved] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const set = (key: keyof T | 'subcategoryId') => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: null }))
    setSaved(null)
    setFailure(null)
  }

  /** `save` returns the confirmation message. */
  const submit = (
    validate: () => typeof errors,
    save: () => Promise<string>,
    reset: Partial<T>,
  ) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const found = validate()
    setErrors(found)
    if (Object.values(found).some(Boolean)) {
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setSaving(true)
    setFailure(null)
    try {
      const message = await save()
      setValues((v) => ({ ...v, ...reset }))
      setSaved(message)
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return { values, errors, saved, failure, saving, set, submit }
}
