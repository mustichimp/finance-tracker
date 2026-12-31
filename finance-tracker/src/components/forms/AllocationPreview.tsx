import { allocate } from '../../lib/allocation'
import { daysInclusive, monthKey } from '../../lib/dates'
import { formatDate, formatMonth } from '../../lib/format'
import { formatCents } from '../../lib/money'
import type { Cents, ISODate } from '../../types/domain'

interface Props {
  total: Cents
  start: ISODate
  end: ISODate
  today: ISODate
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function AllocationPreview({ total, start, end, today }: Props) {
  const months = allocate(total, start, end)
  const startsLater = monthKey(start) > monthKey(today)

  return (
    <section aria-label="Allocation preview" className="rounded-xl border border-line bg-white">
      <div className="border-b border-line p-3">
        <h2 className="font-semibold">Monthly split</h2>
        <p className="text-sm text-muted">
          {formatCents(total)} over {plural(daysInclusive(start, end), 'day')} in {plural(months.length, 'month')}
        </p>
        {startsLater && (
          <p className="mt-1 text-sm text-loan">
            Nothing shows in totals until {formatDate(`${monthKey(start)}-01` as ISODate)}.
          </p>
        )}
      </div>
      <div className="max-h-72 overflow-y-auto">
        <table className="w-full text-sm tabular-nums">
          <thead className="sr-only">
            <tr><th>Month</th><th>Days</th><th>Share</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {months.map((month) => (
              <tr key={month.date}>
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  {formatMonth(month.date)}
                  <span className="block text-xs font-normal text-muted">
                    {monthKey(month.date) <= monthKey(today) ? 'Counts now' : 'Counts when the month starts'}
                  </span>
                </th>
                <td className="px-2 py-2 text-right text-muted">{plural(month.days, 'day')}</td>
                <td className="px-3 py-2 text-right font-semibold">{formatCents(month.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
