import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/student-tracker-2.0/' : '/',
  plugins: [react()],
  publicDir: false,
  server: {
    port: 5173,
  }
})

