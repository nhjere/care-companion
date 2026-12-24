import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // tailwindcss(): scans the source for class names and writes only the CSS they need.
  plugins: [react(), tailwindcss()],
  server: {
    // Dev only: forward API calls to Django so the browser sees one origin.
    proxy: {
      '/api': 'http://localhost:8000',
      '/admin': 'http://localhost:8000',
      '/static': 'http://localhost:8000',
    },
  },
})
