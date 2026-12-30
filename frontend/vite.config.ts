import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    css: true, // tests normally see empty CSS files; ours read the colours in index.css
  },
})
