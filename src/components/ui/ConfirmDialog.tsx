import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { secondaryButton } from './styles'

interface Props {
  title: string
  confirmLabel: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  children: ReactNode
}

/** Native modal dialog: focus is trapped and Escape cancels. Cancel is focused first. */
export function ConfirmDialog({ title, confirmLabel, busy, onConfirm, onCancel, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto max-h-[85dvh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-white p-4 text-ink backdrop:bg-ink/50"
    >
      <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-2 text-sm">{children}</div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="button" onClick={onConfirm} disabled={busy}
          className="min-h-12 rounded-xl bg-danger px-3 font-semibold text-white disabled:opacity-60">
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
