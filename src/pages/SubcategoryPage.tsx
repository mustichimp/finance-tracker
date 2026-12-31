import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { TextField } from '../components/ui/Field'
import { primaryButton, textLink } from '../components/ui/styles'
import { CATEGORY_UI, isCategory, modePath } from '../config/categories'
import { errorMessage, NAME_MAX } from '../lib/forms'
import { SUBCATEGORY_EXAMPLES } from '../lib/subcategories'
import { useFinance } from '../state/financeContext'
import type { Category } from '../types/domain'

export interface SubcategoryLocationState {
  returnTo?: string
}

export function SubcategoryPage() {
  const { category } = useParams()
  if (!isCategory(category)) return <Navigate to="/record" replace />
  return <SubcategoryForm key={category} category={category} />
}

function SubcategoryForm({ category }: { category: Category }) {
  const { data, createSubcategory } = useFinance()
  const navigate = useNavigate()
  const returnTo = (useLocation().state as SubcategoryLocationState | null)?.returnTo
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const ui = CATEGORY_UI[category]
  const existing = data.subcategories.filter((s) => s.category === category)

  const change = (value: string) => {
    setName(value)
    setError(null)
    setAdded(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Enter a name.')
    setSaving(true)
    try {
      const created = await createSubcategory({ category, name })
      if (returnTo) {
        return await navigate(returnTo, { replace: true, state: { subcategoryId: created.id } })
      }
      change('')
      setAdded(created.name)
    } catch (e) {
      setError(errorMessage(e))
    }
    setSaving(false)
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Add {ui.noun} subcategory</h1>
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-4 space-y-4">
        <TextField label="Name" value={name} onChange={change} error={error}
          maxLength={NAME_MAX} autoComplete="off" />
        <div>
          <p className="text-sm text-muted">Examples. Tap one to fill the name; nothing is created until you save.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUBCATEGORY_EXAMPLES[category].map((example) => (
              <button key={example} type="button" onClick={() => change(example)}
                className="min-h-11 rounded-full border border-dashed border-muted px-4 text-sm">
                {example}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" disabled={saving} className={primaryButton}>Add subcategory</button>
        <p role="status" className="text-success">
          {added && (
            <>
              Added {added}.{' '}
              <Link to={modePath(category, ui.modes[0].id)} className={textLink}>
                Record an entry
              </Link>
            </>
          )}
        </p>
      </form>

      {existing.length > 0 && (
        <section className="mt-4">
          <h2 className="font-semibold">Your subcategories</h2>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
            {existing.map((s) => <li key={s.id} className="px-4 py-3 break-words">{s.name}</li>)}
          </ul>
        </section>
      )}
    </>
  )
}
