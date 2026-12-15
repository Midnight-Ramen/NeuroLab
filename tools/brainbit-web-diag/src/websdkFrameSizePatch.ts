/**
 * Narrow runtime transform for `@neurosdk2/websdk@1.0.1` (`dist/index.js`).
 *
 * Root cause observed physically on 8-channel BrainBit Headband Pro (`48.3`, FW `1.11.0`):
 * - `class V` constructs `this.V = new C(..., x, ..., { channelCount: 8, R: 8, ... })`,
 *   which eagerly calls `x(config)` ONCE (= 204 bytes) and passes that literal number by value to `b()`.
 * - `protocol.init()` then configures the headset to `samplesPerPack = 4` (`[11, 4]`, updating
 *   `config.R = 4`), so the headset notifies 104-byte EEG frames.
 * - Because `b()` retained `204`, `104 % 204 !== 0` dropped 100% of 8-channel EEG notifications
 *   with `"incomplete message received"` while `Resist` (36 bytes, unchanged) succeeded.
 *
 * This transform leaves `node_modules` untouched, issues zero undocumented BLE commands,
 * and fails loudly if `@neurosdk2/websdk` changes shape.
 */

const B_LENGTH_TARGET =
  'if(n.byteLength%i!==0)return void t.error("incomplete message received");const r=n.byteLength/i;for(let c=0;c<r;c++)try{const r=a(n,c*i);'

const B_LENGTH_REPLACEMENT =
  'const _sz="function"==typeof i?i():i;if(n.byteLength%_sz!==0)return void t.error("incomplete message received");const r=n.byteLength/_sz;for(let c=0;c<r;c++)try{const r=a(n,c*_sz);'

const C_CONSTRUCTOR_TARGET = 'b(this.m,this.characteristic,this.S(this.config),'
const C_CONSTRUCTOR_REPLACEMENT = 'b(this.m,this.characteristic,()=>this.S(this.config),'

export function isNeurosdkWebsdkEntry(id: string): boolean {
  const cleanId = id.split('?')[0]?.replace(/\\/g, '/') ?? ''
  return cleanId.endsWith('/@neurosdk2/websdk/dist/index.js')
}

export function patchNeurosdkWebsdkFrameSize(code: string): string {
  const bMatches = code.split(B_LENGTH_TARGET).length - 1
  if (bMatches !== 1) {
    throw new Error(
      `Expected exactly 1 frame-length guard in @neurosdk2/websdk/dist/index.js, found ${bMatches}. Check SDK version.`,
    )
  }

  const cMatches = code.split(C_CONSTRUCTOR_TARGET).length - 1
  if (cMatches !== 1) {
    throw new Error(
      `Expected exactly 1 class C subscription call in @neurosdk2/websdk/dist/index.js, found ${cMatches}. Check SDK version.`,
    )
  }

  return code
    .replace(B_LENGTH_TARGET, B_LENGTH_REPLACEMENT)
    .replace(C_CONSTRUCTOR_TARGET, C_CONSTRUCTOR_REPLACEMENT)
}
