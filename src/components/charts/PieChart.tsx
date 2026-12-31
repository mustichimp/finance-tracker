import { Link, useNavigate } from 'react-router'
import { formatCents } from '../../lib/money'
import { ChartTooltip } from './ChartTooltip'
import { useChartSelection } from './useChartSelection'
import { useElementWidth } from './useElementWidth'

export interface PieDatum {
  key: string
  label: string
  cents: number
  color: string
  href: string
}

const SIZE = 192
const R = SIZE / 2 - 2

const point = (turn: number): string => {
  const angle = turn * 2 * Math.PI - Math.PI / 2
  return `${SIZE / 2 + R * Math.cos(angle)},${SIZE / 2 + R * Math.sin(angle)}`
}

const percent = (part: number, total: number): string => {
  const value = (part / total) * 100
  return value < 0.1 ? '<0.1%' : `${value.toFixed(1)}%`
}

export function PieChart({ slices, title }: { slices: PieDatum[]; title: string }) {
  const navigate = useNavigate()
  const [ref, width] = useElementWidth()
  const visible = slices.filter((s) => s.cents > 0)
  const total = visible.reduce((sum, s) => sum + s.cents, 0)
  const { active, down, enter, click, leave } = useChartSelection((key) => {
    const slice = visible.find((s) => s.key === key)
    if (slice) void navigate(slice.href)
  })

  // Each slice starts where the ones before it end (in turns of the circle).
  const arcs = visible.map((slice, i) => {
    const from = visible.slice(0, i).reduce((sum, s) => sum + s.cents, 0) / total
    return { slice, from, to: from + slice.cents / total }
  })
  const current = visible.find((s) => s.key === active)

  return (
    <div ref={ref}>
      <div onPointerLeave={leave}>
        <ChartTooltip x={width / 2} width={width} tip={current ?? null}
          hint="Tap or hover a slice for the amount." />
        <svg width={SIZE} height={SIZE} role="img" aria-label={title} className="mx-auto block">
          {arcs.map(({ slice, from, to }) => {
            const shared = {
              'data-key': slice.key,
              fill: slice.color,
              onPointerDown: down,
              onPointerEnter: enter(slice.key),
              onClick: click(slice.key),
              className: `cursor-pointer stroke-white stroke-2 ${active && active !== slice.key ? 'opacity-55' : ''}`,
            }
            return arcs.length === 1 ? (
              <circle key={slice.key} cx={SIZE / 2} cy={SIZE / 2} r={R} {...shared} />
            ) : (
              <path key={slice.key} {...shared}
                d={`M${SIZE / 2},${SIZE / 2}L${point(from)}A${R},${R} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)}Z`} />
            )
          })}
        </svg>
      </div>
      {/* legend: the same amounts without hovering, and keyboard access to every slice */}
      <ul className="mt-3 divide-y divide-line">
        {visible.map((s) => (
          <li key={s.key}>
            <Link to={s.href} className="flex min-h-12 items-center gap-2 py-1">
              <span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="min-w-0 grow truncate">{s.label}</span>
              <span className="text-sm text-muted tabular-nums">{percent(s.cents, total)}</span>
              <span className="font-semibold tabular-nums">{formatCents(s.cents)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
