import { amountError, dateError, MAX_DATE, MIN_DATE, TITLE_MAX, titleError } from '../../lib/forms'
import { loanBalance } from '../../lib/loans'
import { formatCents, parseAmount } from '../../lib/money'
import { useFinance } from '../../state/financeContext'
import type { Category, DatedEntry, ISODate, Subcategory } from '../../types/domain'
import { AmountField, TextField } from '../ui/Field'
import { FormFooter } from './FormFooter'
import { LoanHelper } from './LoanHelper'
import { SubcategoryField } from './SubcategoryField'
import { useEntryForm } from './useEntryForm'

const SAVE_LABEL: Record<DatedEntry['kind'], string> = {
  'expense.quick': 'Save expense',
  earning: 'Save earning',
  'loan.debit': 'Save debit',
  'loan.credit': 'Save credit',
}

const SAVED_WORD: Record<DatedEntry['kind'], string> = {
  'expense.quick': 'Expense',
  earning: 'Earning',
  'loan.debit': 'Debit',
  'loan.credit': 'Credit',
}

interface Props {
  category: Category
  kind: DatedEntry['kind']
  options: readonly Subcategory[]
}

export function DatedEntryForm({ category, kind, options }: Props) {
  const { data, today, createEntry } = useFinance()
  const { values, errors, saved, failure, saving, set, submit } = useEntryForm(
    { date: today as string, amount: '', title: '' },
    options,
  )

  const validate = () => ({
    subcategoryId: values.subcategoryId ? null : 'Choose a subcategory.',
    date: dateError(values.date),
    amount: amountError(values.amount),
    title: titleError(values.title),
  })

  const save = async () => {
    const amountCents = parseAmount(values.amount)!
    await createEntry({
      kind,
      subcategoryId: values.subcategoryId,
      date: values.date as ISODate,
      amountCents,
      title: values.title,
    })
    return `${SAVED_WORD[kind]} saved: ${formatCents(amountCents)}`
  }

  return (
    <form onSubmit={(e) => void submit(validate, save, { amount: '', title: '' })(e)} noValidate className="space-y-4">
      <SubcategoryField category={category} options={options} value={values.subcategoryId}
        error={errors.subcategoryId} onChange={set('subcategoryId')} />
      <TextField label="Date" type="date" min={MIN_DATE} max={MAX_DATE} value={values.date}
        error={errors.date} onChange={set('date')} />
      <AmountField value={values.amount} error={errors.amount} onChange={set('amount')} />
      <TextField label="Title" maxLength={TITLE_MAX} autoComplete="off" value={values.title}
        error={errors.title} onChange={set('title')} />
      {(kind === 'loan.debit' || kind === 'loan.credit') && (
        <LoanHelper
          kind={kind}
          balance={values.subcategoryId
            ? loanBalance(data, { subcategoryIds: [values.subcategoryId] })
            : null}
          amount={parseAmount(values.amount)}
        />
      )}
      <FormFooter label={SAVE_LABEL[kind]} saving={saving} saved={saved} failure={failure} />
    </form>
  )
}
