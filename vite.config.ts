import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: { input: { host: 'index.html', mock: 'mock.html' } },
    target: 'ES2022',
    sourcemap: true,
  },
})
