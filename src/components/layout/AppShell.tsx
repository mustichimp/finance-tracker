import { useLayoutEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigationType } from 'react-router'
import { useFinance } from '../../state/financeContext'

export function AppShell() {
  const { pathname } = useLocation()
  const { recoveryNotice, dismissRecoveryNotice, syncError } = useFinance()

  const navigation = useNavigationType()
  const [positions] = useState(() => new Map<string, number>())

  // New screens start at the top; Back returns to where you were.
  useLayoutEffect(() => {
    // Braces matter: some browsers return a Promise from scrollTo.
    window.scrollTo(0, navigation === 'POP' ? (positions.get(pathname) ?? 0) : 0)
    const remember = () => positions.set(pathname, window.scrollY)
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [pathname, navigation, positions])

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {pathname !== '/' && (
        <header className="sticky top-0 z-10 -mx-4 flex justify-between border-b border-line bg-paper px-4 pt-[env(safe-area-inset-top)]">
          <Link to="/" className="inline-flex min-h-12 items-center gap-2 pr-4 font-semibold text-brand">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d="M3 9.5 10 3l7 6.5V17h-4.5v-5h-5v5H3z" />
            </svg>
            Home
          </Link>
          {pathname.startsWith('/view/') && (
            <Link to="/view" className="inline-flex min-h-12 items-center pl-4 font-semibold text-brand">View Data</Link>
          )}
        </header>
      )}
      {recoveryNotice && (
        <div role="alert" className="mt-4 rounded-xl border border-loan bg-white p-4 text-sm">
          <p>Saved data was unreadable, so the app started empty. A copy is kept in browser storage as <code className="break-all">{recoveryNotice}</code>.</p>
          <button type="button" onClick={() => void dismissRecoveryNotice()} className="min-h-11 font-semibold text-brand">
            Dismiss
          </button>
        </div>
      )}
      {syncError && (
        <p role="alert" className="mt-4 rounded-xl border border-loan bg-white p-3 text-sm">
          {syncError} What you see may be out of date.
        </p>
      )}
      <main className="flex grow flex-col py-5">
        <Outlet />
      </main>
    </div>
  )
}
