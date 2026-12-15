import { defineConfig, type Plugin } from 'vite'
import { isNeurosdkWebsdkEntry, patchNeurosdkWebsdkFrameSize } from './src/websdkFrameSizePatch'

function websdkFrameSizeWorkaroundPlugin(): Plugin {
  return {
    name: 'websdk-frame-size-workaround',
    enforce: 'pre',
    transform(code, id) {
      if (!isNeurosdkWebsdkEntry(id)) {
        return null
      }
      return {
        code: patchNeurosdkWebsdkFrameSize(code),
        map: null,
      }
    },
  }
}

export default defineConfig({
  plugins: [websdkFrameSizeWorkaroundPlugin()],
  optimizeDeps: {
    // Serve @neurosdk2/websdk ESM directly through Vite transform so dev & build share the exact frame-size fix.
    exclude: ['@neurosdk2/websdk'],
  },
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
