import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // works under a GitHub Pages sub-path (routing uses the URL hash)
  plugins: [react(), tailwindcss()],
})
