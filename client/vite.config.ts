import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Express API runs on port 3001 during development; /api requests are proxied to it.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
