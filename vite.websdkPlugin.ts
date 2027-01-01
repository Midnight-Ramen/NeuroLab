import type { Plugin } from 'vite'
import {
  isNeurosdkWebsdkEntry,
  patchNeurosdkWebsdkFrameSize,
} from './src/services/signals/brainbit/websdkFrameSizePatch'

export function websdkFrameSizeWorkaroundPlugin(): Plugin {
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
