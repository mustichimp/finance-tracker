import { useNavigate } from 'react-router'
import { axisLabel, niceMax } from './scale'
import { ChartTooltip } from './ChartTooltip'
import { useChartSelection } from './useChartSelection'
import { useElementWidth } from './useElementWidth'

export interface BarDatum {
  key: string
  short: string // axis label, e.g. "Jan"
  label: string // tooltip label, e.g. "Jan 2026"
  cents: number
  href: string
}

const HEIGHT = 176
const TOP = 8
const BOTTOM = 22
const LEFT = 36

/** Bar with a 4px rounded top, square on the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

export function BarChart({ bars, color, title }: { bars: BarDatum[]; color: string; title: string }) {
  const navigate = useNavigate()
  const [ref, width] = useElementWidth()
  const { active, down, enter, click, leave } = useChartSelection((key) => {
    const bar = bars.find((b) => b.key === key)
    if (bar) void navigate(bar.href)
  })

  const max = niceMax(Math.max(0, ...bars.map((b) => b.cents)))
  const plot = HEIGHT - TOP - BOTTOM
  const slot = Math.max(0, width - LEFT) / bars.length
  const barWidth = Math.max(2, Math.min(24, slot - 4))
  const centre = (i: number) => LEFT + slot * i + slot / 2
  const index = bars.findIndex((b) => b.key === active)

  return (
    <div ref={ref} onPointerLeave={leave}>
      <ChartTooltip x={index >= 0 ? centre(index) : 0} width={width}
        tip={bars[index] ?? null} hint="Tap or hover a month for the amount." />
      <svg width={width} height={HEIGHT} role="img" aria-label={`${title}, by month`} className="block select-none">
        {[0, 0.5, 1].map((t) => {
          const y = TOP + plot * (1 - t)
          return (
            <g key={t}>
              <line x1={LEFT} x2={width} y1={y} y2={y} className="stroke-line" />
              <text x={LEFT - 6} y={y + 4} textAnchor="end" className="fill-muted text-[11px]">
                {axisLabel(max * t)}
              </text>
            </g>
          )
        })}
        {bars.map((bar, i) => {
          const h = bar.cents > 0 ? Math.max(2, (bar.cents / max) * plot) : 0
          return (
            <g key={bar.key} data-key={bar.key} onPointerDown={down} onPointerEnter={enter(bar.key)}
              onClick={click(bar.key)} className="cursor-pointer">
              {/* full-height hit area, so short and empty months are easy to tap */}
              <rect x={LEFT + slot * i} y={0} width={slot} height={HEIGHT}
                className={active === bar.key ? 'fill-ink/5' : 'fill-transparent'} />
              {h > 0 && <path d={barPath(centre(i) - barWidth / 2, TOP + plot - h, barWidth, h)} fill={color} />}
              <text x={centre(i)} y={HEIGHT - 6} textAnchor="middle" className="fill-muted text-[11px]">
                {slot >= 24 ? bar.short : bar.short[0]}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
