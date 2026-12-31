import { Link } from 'react-router'
import { AccountBar } from '../components/account/AccountBar'
import { MoveLocalData } from '../components/account/MoveLocalData'
import { BalanceCard } from '../components/layout/BalanceCard'
import { primaryButton, secondaryButton, textLink } from '../components/ui/styles'
import { CATEGORY_UI } from '../config/categories'
import { logPath } from '../config/views'
import { dateParts } from '../lib/dates'
import { formatDate } from '../lib/format'
import { categoryTotal, recognizedPostings } from '../lib/ledger'
import { loanBalance } from '../lib/loans'
import { useFinance } from '../state/financeContext'

export function HomePage() {
  const { data, today } = useFinance()
  const { year } = dateParts(today)
  const postings = recognizedPostings(data.entries, today)
  const thisYear = { period: { year } }

  return (
    <>
      <h1 className="text-2xl font-semibold">Finance Tracker</h1>
      <p className="text-muted">{formatDate(today)}</p>
      <MoveLocalData />

      <div className="mt-5 space-y-3">
        <BalanceCard title="Expenses" period={`In ${year}`} bar={CATEGORY_UI.expense.bar} href={logPath('expense', { period: String(year) })}
          cents={categoryTotal(postings, 'expense', thisYear)} />
        <BalanceCard title="Earnings" period={`In ${year}`} bar={CATEGORY_UI.earning.bar} href={logPath('earning', { period: String(year) })}
          cents={categoryTotal(postings, 'earning', thisYear)} />
        <BalanceCard title="Loans" period="Outstanding, all time" bar={CATEGORY_UI.loan.bar} href={logPath('loan')}
          cents={loanBalance(data)} />
      </div>

      <nav className="mt-auto space-y-3 pt-8">
        <Link to="/record" className={primaryButton}>Record Entry</Link>
        <Link to="/view" className={secondaryButton}>View Data</Link>
        <Link to="/settings" className={`${textLink} w-full justify-center`}>Backup and settings</Link>
      </nav>
      <AccountBar />
    </>
  )
}
