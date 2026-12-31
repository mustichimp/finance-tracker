import { Link, useLocation } from 'react-router'
import { subcategoryPath } from '../../config/categories'
import type { Category, Subcategory, SubcategoryId } from '../../types/domain'
import { SelectField } from '../ui/Field'
import { textLink } from '../ui/styles'

interface Props {
  category: Category
  options: readonly Subcategory[]
  value: SubcategoryId
  error: string | null | undefined
  onChange: (id: SubcategoryId) => void
}

export function SubcategoryField({ category, options, value, error, onChange }: Props) {
  const { pathname } = useLocation()
  return (
    <div>
      <SelectField label="Subcategory" value={value} error={error} onChange={onChange}>
        <option value="" disabled>Choose a subcategory</option>
        {options.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </SelectField>
      <Link to={subcategoryPath(category)} replace state={{ returnTo: pathname }} className={`${textLink} text-sm`}>
        Add Subcategory
      </Link>
    </div>
  )
}
