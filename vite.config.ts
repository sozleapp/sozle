import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' keeps asset paths relative so the built app works on GitHub Pages,
// a subfolder, or opened from any static host without extra config.
export default defineConfig({
  base: './',
  plugins: [react()],
})
