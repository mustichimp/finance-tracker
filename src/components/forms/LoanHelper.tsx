import { formatCents, toCents } from '../../lib/money'
import type { Cents } from '../../types/domain'

interface Props {
  kind: 'loan.debit' | 'loan.credit'
  balance: Cents | null
  amount: Cents | null
}

export function LoanHelper({ kind, balance, amount }: Props) {
  const next = balance !== null && amount !== null
    ? toCents(kind === 'loan.credit' ? balance + amount : balance - amount)
    : null

  return (
    <div className="rounded-xl border border-line bg-white p-3 text-sm">
      <p>
        {kind === 'loan.debit'
          ? 'Debit lowers the loan balance, for example when you make a repayment.'
          : 'Credit raises the loan balance, for example when you borrow more.'}
        {' '}A lender statement may use these words the other way round.
      </p>
      {balance !== null && (
        <p className="mt-2 font-medium tabular-nums">
          Balance now {formatCents(balance)}
          {next !== null && `, after saving ${formatCents(next)}`}
        </p>
      )}
      {next !== null && next < 0 && (
        <p className="mt-1 text-danger">This takes the balance below zero.</p>
      )}
    </div>
  )
}
