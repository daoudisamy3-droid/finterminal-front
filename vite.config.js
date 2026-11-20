import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: ['.up.railway.app', '.railway.app']
  },
  // Vitest (F1-a, porté du labo) : lancé par `npm run check:unit`, donc par la CI.
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.{js,jsx}']
  }
})
