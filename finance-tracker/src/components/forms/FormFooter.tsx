import { primaryButton } from '../ui/styles'

interface Props {
  label: string
  saving: boolean
  saved: string | null
  failure: string | null
}

export function FormFooter({ label, saving, saved, failure }: Props) {
  return (
    <div>
      <button type="submit" disabled={saving} className={primaryButton}>{label}</button>
      <p role="status" className="mt-3 font-medium text-success">{saved}</p>
      {failure && <p role="alert" className="font-medium text-danger">{failure}</p>}
    </div>
  )
}
