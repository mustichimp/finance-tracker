import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { formatCents, parseAmount } from '../../lib/money'

// text-base (16px) stops iOS Safari zooming in on focus.
const control =
  'mt-1 block min-h-12 w-full min-w-0 rounded-xl border bg-white px-3 text-base ' +
  'aria-invalid:border-danger'

interface FieldProps {
  label: string
  error?: string | null | undefined
  children: (props: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}

function Field({ label, error, children }: FieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children({
        id,
        className: `${control} ${error ? '' : 'border-line'}`,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && <p id={errorId} className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  )
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string
  value: string
  error?: string | null | undefined
  onChange: (value: string) => void
}

export function TextField({ label, error, onChange, ...input }: InputProps) {
  return (
    <Field label={label} error={error}>
      {(props) => <input {...input} {...props} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

/** Accepts 50 or 50.5 and rewrites it as 50.00 / 50.50 when the field loses focus. */
export function AmountField({ value, onChange, error }: Omit<InputProps, 'label'>) {
  return (
    <TextField
      label="Amount"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0.00"
      value={value}
      error={error}
      onChange={onChange}
      onBlur={() => {
        const cents = parseAmount(value)
        if (cents !== null) onChange(formatCents(cents))
      }}
    />
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
  label: string
  error?: string | null | undefined
  onChange: (value: string) => void
}

export function SelectField({ label, error, onChange, children, ...select }: SelectProps) {
  return (
    <Field label={label} error={error}>
      {(props) => (
        <select {...select} {...props} onChange={(e) => onChange(e.target.value)}>
          {children}
        </select>
      )}
    </Field>
  )
}
