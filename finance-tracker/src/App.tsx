import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/layout/AppShell'
import { EntryPage } from './pages/EntryPage'
import { HomePage } from './pages/HomePage'
import { LogPage } from './pages/LogPage'
import { RecordPage } from './pages/RecordPage'
import { SettingsPage } from './pages/SettingsPage'
import { SubcategoryPage } from './pages/SubcategoryPage'
import { ViewDataPage } from './pages/ViewDataPage'
import { FinanceProvider } from './state/FinanceProvider'

export default function App() {
  return (
    <FinanceProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="record" element={<RecordPage />} />
            <Route path="record/:category/subcategory" element={<SubcategoryPage />} />
            <Route path="record/:category/:mode" element={<EntryPage />} />
            <Route path="view" element={<ViewDataPage />} />
            <Route path="view/:category" element={<LogPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </FinanceProvider>
  )
}
