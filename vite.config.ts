import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { websdkFrameSizeWorkaroundPlugin } from './vite.websdkPlugin'

export default defineConfig({
  plugins: [websdkFrameSizeWorkaroundPlugin(), react()],
  optimizeDeps: {
    exclude: ['@neurosdk2/websdk'],
  },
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
