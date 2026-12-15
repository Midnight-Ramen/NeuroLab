import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: 'localhost',
    port: 5189,
    strictPort: true,
  },
  preview: {
    host: 'localhost',
    port: 4189,
    strictPort: true,
  },
})
