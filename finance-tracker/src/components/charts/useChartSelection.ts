import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'

/**
 * Mouse: hover shows the amount, click opens the entries.
 * Touch: first tap shows the amount, a second tap (or "View entries") opens them.
 */
export function useChartSelection(open: (key: string) => void) {
  const [active, setActive] = useState<string | null>(null)
  const pointer = useRef('mouse')

  const down = (event: PointerEvent) => {
    pointer.current = event.pointerType
  }
  const enter = (key: string) => (event: PointerEvent) => {
    if (event.pointerType === 'mouse') setActive(key)
  }
  const click = (key: string) => () => {
    if (pointer.current === 'mouse' || active === key) open(key)
    else setActive(key)
  }
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') setActive(null)
  }

  return { active, down, enter, click, leave }
}
