import { Link } from 'react-router'
import { formatCents } from '../../lib/money'

interface Props {
  /** Horizontal centre of the mark, in px, and the chart width to stay inside. */
  x: number
  width: number
  tip: { label: string; cents: number; href: string } | null
  hint: string
}

const TIP_WIDTH = 248

/** A reserved lane above the plot, so the tooltip never covers marks or shifts the page. */
export function ChartTooltip({ x, width, tip, hint }: Props) {
  const tipWidth = Math.min(TIP_WIDTH, width)
  const left = Math.max(0, Math.min(x - tipWidth / 2, width - tipWidth))

  return (
    <div className="relative h-16" aria-live="polite">
      {tip ? (
        <div role="tooltip" style={{ left, width: tipWidth }}
          className="absolute top-1 flex min-h-14 items-center justify-between gap-2 rounded-xl bg-ink py-1 pr-1 pl-3 text-white">
          <p className="min-w-0 leading-tight">
            <span className="block font-semibold break-all tabular-nums">{formatCents(tip.cents)}</span>
            <span className="block truncate text-xs">{tip.label}</span>
          </p>
          <Link to={tip.href} className="flex min-h-11 shrink-0 items-center rounded-lg bg-white px-3 text-sm font-semibold text-ink">
            View entries
          </Link>
        </div>
      ) : (
        <p className="pt-5 text-center text-sm text-muted">{hint}</p>
      )}
    </div>
  )
}
