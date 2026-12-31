import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** Filters live in the URL, so Back and reload keep them. */
export function useQueryState() {
  const [params, setParams] = useSearchParams()
  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(patch)) {
            if (value === null) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )
  return [params, update] as const
}
