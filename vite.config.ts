import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

/** A secret key in a VITE_ variable would be published with the site, so stop the build. */
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  return payload !== undefined && atob(payload.replace(/-/g, '+').replace(/_/g, '/')).includes('"service_role"')
}

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, '.', 'VITE_').VITE_SUPABASE_ANON_KEY?.trim()
  if (key && isSecretKey(key)) {
    throw new Error('VITE_SUPABASE_ANON_KEY is a SECRET key. Use the publishable key, and rotate the secret one.')
  }
  return {
    base: './', // works under a GitHub Pages sub-path (routing uses the URL hash)
    plugins: [react(), tailwindcss()],
    build: { chunkSizeWarningLimit: 600 }, // most of the size is React and the Supabase client
  }
})
