/**
 * NeuroLab EMG-01 — Spiker:bit BLE UART v1 (`NL-SB1`) wire protocol parser,
 * chunker, and command builders.
 *
 * Strictly validated for fragmented/coalesced BLE notifications and bounded limits.
 */

export const MICROBIT_UART_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
/** CODAL MicroBitUARTService TX characteristic (micro:bit -> browser notifications/indications). */
export const MICROBIT_UART_TX_CHARACTERISTIC_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
/** CODAL MicroBitUARTService RX characteristic (browser -> micro:bit writes). */
export const MICROBIT_UART_RX_CHARACTERISTIC_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'
export const DEVICE_INFORMATION_SERVICE_UUID = '0000180a-0000-1000-8000-00805f9b34fb'

export const SPIKERBIT_PROTOCOL_VERSION = 1
export const BLE_UART_CHUNK_BYTES = 20
export const MAX_INBOUND_LINE_BYTES = 512

export type SpikerBitFirmwareVariant = 'diag' | 'emg'

export interface SpikerBitHandshake {
  protocolVersion: number
  variant: SpikerBitFirmwareVariant
  firmwareVersion: string
  deviceId: string
  capabilities: string[]
  servoPin: 'none' | 'P0'
}

export const OPEN_EMG_ID = 'NL-SB-EMG-OPEN'

export function instructorEmgEnabled(): boolean {
  return import.meta.env.VITE_INSTRUCTOR_EMG === '1' &&
    ['localhost', '127.0.0.1'].includes(location.hostname)
}

export function firmwareError(h: SpikerBitHandshake): string | null {
  if (h.protocolVersion !== SPIKERBIT_PROTOCOL_VERSION) {
    return `Incompatible protocol v${h.protocolVersion} (expected v${SPIKERBIT_PROTOCOL_VERSION}).`
  }
  if (h.variant === 'emg' && h.deviceId === OPEN_EMG_ID) {
    if (h.servoPin !== 'none' || h.capabilities.length !== 1 || h.capabilities[0] !== 'emg-env') {
      return 'Invalid instructor firmware: expected emg-env only and no servo pin.'
    }
    return instructorEmgEnabled() ? null :
      'NL-SB-EMG-OPEN is instructor-only. Use the local instructor server at http://localhost:5184/devices#station-connect.'
  }
  const diagnostic = h.variant === 'diag'
  const known = diagnostic ? ['NL-SB-DIAG', 'NL-SB-DIAG-JW', 'NL-SB-DIAG-OPEN'].includes(h.deviceId)
    : h.deviceId === 'NL-SB-EMG'
  if (!known) return `Unrecognized firmware identity "${h.deviceId}".`
  if (diagnostic ? h.servoPin !== 'none' : h.servoPin !== 'P0' || !h.capabilities.includes('emg-env')) {
    return `Invalid capabilities or servo pin declaration "${h.servoPin}" for ${h.variant} firmware.`
  }
  return null
}

export type ParsedSpikerBitMessage =
  | { kind: 'handshake'; handshake: SpikerBitHandshake }
  | { kind: 'diag'; seq: number; counter: number; deviceMs: number }
  | { kind: 'emg'; seq: number; musclePower: number; sampleMs: number }
  | { kind: 'status'; streaming: boolean; fwArmed: boolean; fwStopped: boolean; servoDeg: number }
  | { kind: 'ack'; cmd: string; detail: string }
  | { kind: 'malformed'; raw: string; error: string }

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function parseStrictInt(token: string | undefined): number | null {
  if (!token || !/^-?\d+$/.test(token.trim())) return null
  const value = Number(token.trim())
  return Number.isSafeInteger(value) ? value : null
}

function parseStrictFinite(token: string | undefined): number | null {
  if (!token || !/^-?\d+(?:\.\d+)?$/.test(token.trim())) return null
  const value = Number(token.trim())
  return Number.isFinite(value) ? value : null
}

/**
 * Parses one trimmed NL-SB1 line into a strongly validated discriminated union.
 */
export function parseSpikerBitLine(rawLine: string): ParsedSpikerBitMessage {
  const trimmed = rawLine.trim()
  if (!trimmed) {
    return { kind: 'malformed', raw: rawLine, error: 'Empty frame' }
  }
  if (trimmed.length > MAX_INBOUND_LINE_BYTES) {
    return { kind: 'malformed', raw: trimmed.slice(0, 64), error: 'Frame exceeds maximum line length' }
  }

  const parts = trimmed.split(',')
  const tag = parts[0]

  if (tag === 'H') {
    if (parts.length < 7) {
      return { kind: 'malformed', raw: trimmed, error: 'Incomplete handshake frame' }
    }
    const protocolVersion = parseStrictInt(parts[1])
    const variant = parts[2]?.trim()
    const firmwareVersion = parts[3]?.trim() ?? ''
    const deviceId = parts[4]?.trim() ?? ''
    const capsRaw = parts[5]?.trim() ?? ''
    const servoPinRaw = parts[6]?.trim()

    if (protocolVersion === null || protocolVersion < 1) {
      return { kind: 'malformed', raw: trimmed, error: 'Invalid protocol version in handshake' }
    }
    if (variant !== 'diag' && variant !== 'emg') {
      return { kind: 'malformed', raw: trimmed, error: `Unknown firmware variant "${variant ?? ''}"` }
    }
    if (!firmwareVersion || !deviceId) {
      return { kind: 'malformed', raw: trimmed, error: 'Missing firmware version or device identity' }
    }
    if (servoPinRaw !== 'none' && servoPinRaw !== 'P0') {
      return { kind: 'malformed', raw: trimmed, error: `Invalid servo pin "${servoPinRaw ?? ''}" (expected P0 or none)` }
    }
    return {
      kind: 'handshake',
      handshake: {
        protocolVersion,
        variant,
        firmwareVersion,
        deviceId,
        capabilities: capsRaw ? capsRaw.split(':').filter(Boolean) : [],
        servoPin: servoPinRaw,
      },
    }
  }

  if (tag === 'D') {
    if (parts.length < 4) {
      return { kind: 'malformed', raw: trimmed, error: 'Incomplete diagnostic counter frame' }
    }
    const seq = parseStrictInt(parts[1])
    const counter = parseStrictInt(parts[2])
    const deviceMs = parseStrictInt(parts[3])
    if (seq === null || seq < 0 || counter === null || counter < 0 || deviceMs === null || deviceMs < 0) {
      return { kind: 'malformed', raw: trimmed, error: 'Invalid numeric fields in D frame' }
    }
    return { kind: 'diag', seq, counter, deviceMs }
  }

  if (tag === 'E') {
    if (parts.length < 4) {
      return { kind: 'malformed', raw: trimmed, error: 'Incomplete EMG frame' }
    }
    const seq = parseStrictInt(parts[1])
    const musclePower = parseStrictFinite(parts[2])
    const sampleMs = parseStrictInt(parts[3])
    if (
      seq === null ||
      seq < 0 ||
      musclePower === null ||
      musclePower < 0 ||
      musclePower > 1023 ||
      sampleMs === null ||
      sampleMs < 0 || sampleMs > 0xffffffff
    ) {
      return { kind: 'malformed', raw: trimmed, error: 'Out-of-range or non-numeric fields in E frame' }
    }
    return { kind: 'emg', seq, musclePower, sampleMs }
  }

  if (tag === 'K') {
    if (parts.length < 5) {
      return { kind: 'malformed', raw: trimmed, error: 'Incomplete status frame' }
    }
    const streaming = parseStrictInt(parts[1])
    const armed = parseStrictInt(parts[2])
    const stopped = parseStrictInt(parts[3])
    const servoDeg = parseStrictInt(parts[4])
    if (
      (streaming !== 0 && streaming !== 1) ||
      (armed !== 0 && armed !== 1) ||
      (stopped !== 0 && stopped !== 1) ||
      servoDeg === null ||
      servoDeg < 0 ||
      servoDeg > 180
    ) {
      return { kind: 'malformed', raw: trimmed, error: 'Invalid status bitfield or servo angle in K frame' }
    }
    return {
      kind: 'status',
      streaming: streaming === 1,
      fwArmed: armed === 1,
      fwStopped: stopped === 1,
      servoDeg,
    }
  }

  if (tag === 'A') {
    if (parts.length < 2) {
      return { kind: 'malformed', raw: trimmed, error: 'Incomplete ACK frame' }
    }
    const cmd = parts[1]?.trim() ?? ''
    if (!cmd) {
      return { kind: 'malformed', raw: trimmed, error: 'Missing ACK command token' }
    }
    return {
      kind: 'ack',
      cmd,
      detail: parts.slice(2).join(',').trim(),
    }
  }

  return { kind: 'malformed', raw: trimmed, error: `Unknown frame tag "${tag ?? ''}"` }
}

/**
 * Reassembles fragmented and coalesced BLE UART chunks into complete `\n`-delimited lines.
 */
export class UartLineReassembler {
  private buffer = ''
  private droppedOverflow = false

  push(chunk: Uint8Array | string): string[] {
    const text = typeof chunk === 'string' ? chunk : textDecoder.decode(chunk, { stream: true })
    if (!text) return []

    const lines: string[] = []
    this.buffer += text

    while (true) {
      const nlIdx = this.buffer.indexOf('\n')
      if (nlIdx === -1) break
      const rawLine = this.buffer.slice(0, nlIdx).replace(/\r$/, '')
      this.buffer = this.buffer.slice(nlIdx + 1)
      if (this.droppedOverflow) {
        this.droppedOverflow = false
        continue
      }
      if (rawLine.length > MAX_INBOUND_LINE_BYTES) {
        continue
      }
      if (rawLine.trim().length > 0) {
        lines.push(rawLine)
      }
    }

    if (this.buffer.length > MAX_INBOUND_LINE_BYTES) {
      this.buffer = ''
      this.droppedOverflow = true
    }

    return lines
  }

  reset(): void {
    this.buffer = ''
    this.droppedOverflow = false
  }
}

/** Splits an outbound newline-terminated command into <=20-byte BLE ATT packets. */
export function chunkUartPayload(line: string, maxChunkBytes = BLE_UART_CHUNK_BYTES): Uint8Array[] {
  const normalized = line.endsWith('\n') ? line : `${line}\n`
  const encoded = textEncoder.encode(normalized)
  const chunks: Uint8Array[] = []
  for (let offset = 0; offset < encoded.length; offset += maxChunkBytes) {
    chunks.push(encoded.slice(offset, Math.min(encoded.length, offset + maxChunkBytes)))
  }
  return chunks
}

export const spikerBitCommands = {
  ident: (): string => 'I\n',
  ping: (token: number | string): string => `P,${String(token).replace(/[\r\n,]/g, '')}\n`,
  stream: (enabled: boolean): string => `S,${enabled ? 1 : 0}\n`,
  arm: (armed: boolean): string => `W,${armed ? 1 : 0}\n`,
  servo: (angleDeg: number): string => {
    const clamped = Math.max(0, Math.min(180, Math.round(Number.isFinite(angleDeg) ? angleDeg : 0)))
    return `M,${clamped}\n`
  },
  ledMask: (rows: readonly number[]): string => {
    const normalized = Array.from({ length: 5 }, (_, idx) => {
      const raw = rows[idx] ?? 0
      return Math.max(0, Math.min(31, Math.round(Number.isFinite(raw) ? raw : 0))) & 31
    })
    return `L,${normalized.join(',')}\n`
  },
  clearLed: (): string => 'L,0,0,0,0,0\n',
  stop: (): string => 'X\n',
  resetStop: (): string => 'R\n',
}
