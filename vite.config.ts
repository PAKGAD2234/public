import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Port 3000 matches Supabase Auth's default Site URL (http://localhost:3000)
export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  preview: { port: 3000 },
})
