import { amountError, dateError, MAX_DATE, MIN_DATE, rangeError, TITLE_MAX, titleError } from '../../lib/forms'
import { formatCents, parseAmount } from '../../lib/money'
import { useFinance } from '../../state/financeContext'
import type { ISODate, Subcategory } from '../../types/domain'
import { AmountField, TextField } from '../ui/Field'
import { AllocationPreview } from './AllocationPreview'
import { FormFooter } from './FormFooter'
import { SubcategoryField } from './SubcategoryField'
import { useEntryForm } from './useEntryForm'

export function DistributedForm({ options }: { options: readonly Subcategory[] }) {
  const { today, createDistributedExpense } = useFinance()
  const { values, errors, saved, failure, saving, set, submit } = useEntryForm(
    { startDate: today as string, endDate: '', amount: '', title: '' },
    options,
  )

  const start = dateError(values.startDate) ? null : (values.startDate as ISODate)
  const end = dateError(values.endDate) ? null : (values.endDate as ISODate)
  const range = start && end ? rangeError(start, end) : null
  const total = parseAmount(values.amount)

  const validate = () => ({
    subcategoryId: values.subcategoryId ? null : 'Choose a subcategory.',
    startDate: dateError(values.startDate),
    endDate: dateError(values.endDate) ?? range,
    amount: amountError(values.amount),
    title: titleError(values.title),
  })

  const save = async () => {
    const amountCents = parseAmount(values.amount)!
    await createDistributedExpense({
      subcategoryId: values.subcategoryId,
      startDate: values.startDate as ISODate,
      endDate: values.endDate as ISODate,
      amountCents,
      title: values.title,
    })
    return `Distributed expense saved: ${formatCents(amountCents)}`
  }

  return (
    <form
      onSubmit={(e) => void submit(validate, save, { endDate: '', amount: '', title: '' })(e)}
      noValidate
      className="space-y-4"
    >
      <SubcategoryField category="expense" options={options} value={values.subcategoryId}
        error={errors.subcategoryId} onChange={set('subcategoryId')} />
      <div className="grid gap-4 min-[360px]:grid-cols-2">
        <TextField label="Start date" type="date" min={MIN_DATE} max={MAX_DATE} value={values.startDate}
          error={errors.startDate} onChange={set('startDate')} />
        <TextField label="End date" type="date" min={values.startDate || MIN_DATE} max={MAX_DATE}
          value={values.endDate} error={errors.endDate ?? range} onChange={set('endDate')} />
      </div>
      <AmountField value={values.amount} error={errors.amount} onChange={set('amount')} />
      <TextField label="Title" maxLength={TITLE_MAX} autoComplete="off" value={values.title}
        error={errors.title} onChange={set('title')} />
      {start && end && !range && total !== null && (
        <AllocationPreview total={total} start={start} end={end} today={today} />
      )}
      <FormFooter label="Save distributed expense" saving={saving} saved={saved} failure={failure} />
    </form>
  )
}
