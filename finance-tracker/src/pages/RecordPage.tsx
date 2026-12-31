import { Link } from 'react-router'
import { textLink } from '../components/ui/styles'
import { CATEGORY_UI, modePath, subcategoryPath } from '../config/categories'
import { canRecord } from '../lib/subcategories'
import { useFinance } from '../state/financeContext'
import { CATEGORIES } from '../types/domain'

export function RecordPage() {
  const { data } = useFinance()

  return (
    <>
      <h1 className="text-2xl font-semibold">Record Entry</h1>
      <div className="mt-4 space-y-4">
        {CATEGORIES.map((category) => {
          const ui = CATEGORY_UI[category]
          return (
            <section key={category} className={`rounded-r-2xl border border-l-4 border-line bg-white p-4 ${ui.bar}`}>
              <h2 className="text-lg font-semibold">{ui.title}</h2>
              {!canRecord(data.subcategories, category) && (
                <p className="text-sm text-muted">Add a subcategory before recording.</p>
              )}
              <div className="mt-3 flex gap-3">
                {ui.modes.map((mode) => (
                  <Link key={mode.id} to={modePath(category, mode.id)}
                    className="min-h-16 flex-1 rounded-xl border border-line bg-paper px-3 py-2 active:border-brand">
                    <span className="block font-semibold">{mode.label}</span>
                    <span className="block text-sm text-muted">{mode.hint}</span>
                  </Link>
                ))}
              </div>
              <Link to={subcategoryPath(category)} className={`${textLink} mt-1`}>Add Subcategory</Link>
            </section>
          )
        })}
      </div>
    </>
  )
}
