import { Link, Navigate, NavLink, useParams } from 'react-router'
import { DatedEntryForm } from '../components/forms/DatedEntryForm'
import { DistributedForm } from '../components/forms/DistributedForm'
import { primaryButton } from '../components/ui/styles'
import { CATEGORY_UI, isCategory, modePath, subcategoryPath } from '../config/categories'
import { useFinance } from '../state/financeContext'

export function EntryPage() {
  const params = useParams()
  const { data } = useFinance()

  if (!isCategory(params.category)) return <Navigate to="/record" replace />
  const category = params.category
  const ui = CATEGORY_UI[category]
  const mode = ui.modes.find((m) => m.id === params.mode)
  if (!mode) return <Navigate to="/record" replace />

  const options = data.subcategories.filter((s) => s.category === category)

  return (
    <>
      <h1 className={`text-2xl font-semibold ${ui.text}`}>
        {ui.modes.length > 1 ? `${ui.title}: ${mode.label}` : ui.title}
      </h1>

      {ui.modes.length > 1 && (
        <nav aria-label="Entry type" className="mt-3 flex rounded-xl border border-line bg-white p-1">
          {ui.modes.map((m) => (
            <NavLink key={m.id} to={modePath(category, m.id)} replace
              className={({ isActive }) =>
                `flex min-h-11 flex-1 items-center justify-center rounded-lg font-semibold ${isActive ? 'bg-ink text-white' : 'text-muted'}`
              }>
              {m.label}
            </NavLink>
          ))}
        </nav>
      )}

      <div className="mt-4">
        {options.length === 0 ? (
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="font-semibold">Add a subcategory first</p>
            <p className="mt-1 mb-4 text-muted">Every {ui.noun} entry belongs to a subcategory you name.</p>
            <Link to={subcategoryPath(category)} replace
              state={{ returnTo: modePath(category, mode.id) }} className={primaryButton}>
              Add Subcategory
            </Link>
          </div>
        ) : mode.kind === 'expense.distributed' ? (
          <DistributedForm options={options} />
        ) : (
          <DatedEntryForm key={category} category={category} kind={mode.kind} options={options} />
        )}
      </div>
    </>
  )
}
