import { createContext, useContext } from 'react'

export interface Account {
  id: string
  email: string
}

export interface AuthContextValue {
  /** False until the site has been connected to Supabase. */
  available: boolean
  account: Account | null
  error: string | null
  signIn(): Promise<void>
  signOut(): Promise<void>
  /** Permanently removes the account and everything stored in it. */
  deleteAccount(): Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
