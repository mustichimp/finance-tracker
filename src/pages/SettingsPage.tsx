import { AccountPanel } from '../components/account/AccountPanel'
import { BackupPanel } from '../components/settings/BackupPanel'
import { RetentionPanel } from '../components/settings/RetentionPanel'

export function SettingsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Backup and settings</h1>
      <div className="mt-4 space-y-4">
        <AccountPanel />
        <BackupPanel />
        <RetentionPanel />
      </div>
    </>
  )
}
