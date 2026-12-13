import {
  DEVICE_INFORMATION_SERVICE_UUID,
  MICROBIT_UART_RX_CHARACTERISTIC_UUID,
  MICROBIT_UART_SERVICE_UUID,
  MICROBIT_UART_TX_CHARACTERISTIC_UUID,
  chunkUartPayload,
} from './SpikerBitProtocol'

export type BleDiscoveryMode = 'microbit' | 'all'

export interface StationSelection {
  sticker?: string
  deviceId?: string
  reconnect?: boolean
}

export interface BleDiscoveredCharacteristic {
  uuid: string
  label: string
  properties: string[]
}

export interface BleDiscoveredService {
  uuid: string
  label: string
  characteristics: BleDiscoveredCharacteristic[]
}

export interface BleGattProfileSnapshot {
  discoveryMode: BleDiscoveryMode
  deviceId: string
  deviceName: string
  enumeratedAt: number
  hasUartService: boolean
  hasUartTx: boolean
  hasUartRx: boolean
  services: BleDiscoveredService[]
  deviceInfo: {
    firmwareRevision?: string
    hardwareRevision?: string
    modelNumber?: string
  }
}

export interface BleUartConnection {
  readonly deviceId: string
  readonly deviceName: string
  readonly gattProfile: BleGattProfileSnapshot
  writeLine(line: string, authorize?: () => boolean): Promise<void>
  onReceive(listener: (chunk: Uint8Array | string) => void): () => void
  onDisconnect(listener: () => void): () => void
  disconnect(): Promise<void>
}

export interface BleUartTransport {
  isSupported(): boolean
  requestAndConnect(options?: { discoveryMode?: BleDiscoveryMode; station?: StationSelection }): Promise<BleUartConnection>
}

const KNOWN_UUID_LABELS: Record<string, string> = {
  [MICROBIT_UART_SERVICE_UUID]: 'micro:bit / Nordic UART Service',
  [MICROBIT_UART_TX_CHARACTERISTIC_UUID]: 'UART TX (micro:bit → Browser Indicate/Notify)',
  [MICROBIT_UART_RX_CHARACTERISTIC_UUID]: 'UART RX (Browser → micro:bit Write)',
  [DEVICE_INFORMATION_SERVICE_UUID]: 'Device Information Service',
  '00002a26-0000-1000-8000-00805f9b34fb': 'Firmware Revision String',
  '00002a27-0000-1000-8000-00805f9b34fb': 'Hardware Revision String',
  '00002a24-0000-1000-8000-00805f9b34fb': 'Model Number String',
  'e95dd91d-251d-470a-a062-fa1922dfa9a8': 'micro:bit LED Service',
  'e95d9882-251d-470a-a062-fa1922dfa9a8': 'micro:bit Button Service',
}

interface WebBleCharacteristic {
  uuid?: string
  properties?: {
    read?: boolean
    writeWithoutResponse?: boolean
    write?: boolean
    notify?: boolean
    indicate?: boolean
  }
  readValue?(): Promise<DataView>
  startNotifications(): Promise<WebBleCharacteristic>
  stopNotifications?(): Promise<WebBleCharacteristic>
  writeValueWithResponse?(value: BufferSource): Promise<void>
  writeValueWithoutResponse?(value: BufferSource): Promise<void>
  writeValue?(value: BufferSource): Promise<void>
  addEventListener(type: string, listener: (event: Event) => void): void
  removeEventListener(type: string, listener: (event: Event) => void): void
}

interface WebBleService {
  uuid?: string
  getCharacteristic(uuid: string): Promise<WebBleCharacteristic>
  getCharacteristics?(): Promise<WebBleCharacteristic[]>
}

interface WebBleServer {
  connected: boolean
  connect(): Promise<WebBleServer>
  disconnect(): void
  getPrimaryService(uuid: string): Promise<WebBleService>
  getPrimaryServices?(): Promise<WebBleService[]>
}

interface WebBleDevice {
  id: string
  name?: string
  gatt?: WebBleServer
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

interface WebBluetoothApi {
  getDevices?(): Promise<WebBleDevice[]>
  requestDevice(options: {
    filters?: Array<{ namePrefix?: string; services?: string[] }>
    acceptAllDevices?: boolean
    optionalServices?: string[]
  }): Promise<WebBleDevice>
}

function getWebBluetoothApi(): WebBluetoothApi | null {
  if (typeof navigator === 'undefined') return null
  const nav = navigator as Navigator & { bluetooth?: WebBluetoothApi }
  return nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function' ? nav.bluetooth : null
}

export function supportsRememberedBoards() {
  return typeof getWebBluetoothApi()?.getDevices === 'function'
}

export async function selectStationBoard(bt: WebBluetoothApi, mode: BleDiscoveryMode, optionalServices: string[], station?: StationSelection) {
  const name = station?.sticker && 'BBC micro:bit [' + station.sticker.toLowerCase() + ']'
  if (station?.sticker !== undefined && !/^[a-z]{5}$/i.test(station.sticker)) throw Error('Invalid saved station name.')
  let device: WebBleDevice | undefined
  if (station?.reconnect) {
    if (!bt.getDevices || !station.deviceId) throw Error('Remembered boards unavailable. Use Connect Spiker:bit to select your board.')
    device = (await bt.getDevices()).find(d => d.id === station.deviceId)
    if (!device) throw Error('Permission expired. Use Connect Spiker:bit and select the board matching the sticker.')
  } else {
    device = await bt.requestDevice(mode === 'all' ? {acceptAllDevices:true, optionalServices} :
      {filters:[{namePrefix:name ?? 'BBC micro:bit'}], optionalServices})
  }
  if (station && (!/^BBC micro:bit \[[a-z]{5}\]$/i.test(device.name ?? '') || (name && device.name?.toLowerCase() !== name.toLowerCase()) || (station.deviceId && device.id !== station.deviceId))) {
    throw Error('Wrong station board. Match the sticker; explicitly forget the saved assignment before replacing a board.')
  }
  return device
}

function describeCharProperties(props?: WebBleCharacteristic['properties']): string[] {
  if (!props) return []
  const list: string[] = []
  if (props.read) list.push('read')
  if (props.write) list.push('write')
  if (props.writeWithoutResponse) list.push('writeWithoutResponse')
  if (props.notify) list.push('notify')
  if (props.indicate) list.push('indicate')
  return list
}

async function readOptionalUtf8Characteristic(
  service: WebBleService,
  uuid: string,
): Promise<string | undefined> {
  try {
    const ch = await service.getCharacteristic(uuid)
    if (!ch.readValue) return undefined
    const view = await ch.readValue()
    return new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset, view.byteLength)).replace(/\0/g, '').trim()
  } catch {
    return undefined
  }
}

async function enumerateGattProfile(
  server: WebBleServer,
  device: WebBleDevice,
  discoveryMode: BleDiscoveryMode,
  txChar: WebBleCharacteristic,
  rxChar: WebBleCharacteristic,
): Promise<BleGattProfileSnapshot> {
  const discoveredServices: BleDiscoveredService[] = []
  const deviceInfo: BleGattProfileSnapshot['deviceInfo'] = {}

  try {
    const primaryServices = server.getPrimaryServices ? await server.getPrimaryServices() : []
    for (const svc of primaryServices) {
      const svcUuid = (svc.uuid ?? '').toLowerCase()
      const charList: BleDiscoveredCharacteristic[] = []
      try {
        const chars = svc.getCharacteristics ? await svc.getCharacteristics() : []
        for (const ch of chars) {
          const chUuid = (ch.uuid ?? '').toLowerCase()
          charList.push({
            uuid: chUuid,
            label: KNOWN_UUID_LABELS[chUuid] ?? 'GATT Characteristic',
            properties: describeCharProperties(ch.properties),
          })
        }
      } catch {
        // Ignore restricted characteristic inspection
      }
      discoveredServices.push({
        uuid: svcUuid,
        label: KNOWN_UUID_LABELS[svcUuid] ?? 'GATT Primary Service',
        characteristics: charList,
      })
    }
  } catch {
    // Fallback minimal summary when full service enumeration is unavailable
  }

  if (!discoveredServices.some(s => s.uuid === MICROBIT_UART_SERVICE_UUID)) {
    discoveredServices.unshift({
      uuid: MICROBIT_UART_SERVICE_UUID,
      label: KNOWN_UUID_LABELS[MICROBIT_UART_SERVICE_UUID] ?? 'micro:bit UART Service',
      characteristics: [
        {
          uuid: MICROBIT_UART_TX_CHARACTERISTIC_UUID,
          label: KNOWN_UUID_LABELS[MICROBIT_UART_TX_CHARACTERISTIC_UUID] ?? 'UART TX',
          properties: describeCharProperties(txChar.properties),
        },
        {
          uuid: MICROBIT_UART_RX_CHARACTERISTIC_UUID,
          label: KNOWN_UUID_LABELS[MICROBIT_UART_RX_CHARACTERISTIC_UUID] ?? 'UART RX',
          properties: describeCharProperties(rxChar.properties),
        },
      ],
    })
  }

  try {
    const infoService = await server.getPrimaryService(DEVICE_INFORMATION_SERVICE_UUID)
    deviceInfo.firmwareRevision = await readOptionalUtf8Characteristic(
      infoService,
      '00002a26-0000-1000-8000-00805f9b34fb',
    )
    deviceInfo.hardwareRevision = await readOptionalUtf8Characteristic(
      infoService,
      '00002a27-0000-1000-8000-00805f9b34fb',
    )
    deviceInfo.modelNumber = await readOptionalUtf8Characteristic(
      infoService,
      '00002a24-0000-1000-8000-00805f9b34fb',
    )
  } catch {
    // Device Information Service optional (disabled in minimal firmware builds)
  }

  return {
    discoveryMode,
    deviceId: device.id,
    deviceName: device.name ?? 'BBC micro:bit',
    enumeratedAt: Date.now(),
    hasUartService: true,
    hasUartTx: true,
    hasUartRx: true,
    services: discoveredServices,
    deviceInfo,
  }
}

/**
 * Lightweight direct Web Bluetooth UART transport for BBC micro:bit V2.
 *
 * Security invariants:
 * - Explicit picker or explicit reconnect to one previously verified station ID.
 * - Serializes <=20-byte chunk writes so fragmented ATT packets arrive cleanly in order.
 */
export class WebBluetoothUartTransport implements BleUartTransport {
  isSupported(): boolean {
    return getWebBluetoothApi() !== null
  }

  async requestAndConnect(options?: { discoveryMode?: BleDiscoveryMode; station?: StationSelection }): Promise<BleUartConnection> {
    const bt = getWebBluetoothApi()
    if (!bt) {
      throw new Error(
        'Web Bluetooth is unavailable in this browser. Use Google Chrome on Windows over HTTPS or localhost.',
      )
    }

    const discoveryMode: BleDiscoveryMode = options?.discoveryMode ?? 'microbit'
    const optionalServices = [
      MICROBIT_UART_SERVICE_UUID,
      DEVICE_INFORMATION_SERVICE_UUID,
      'e95dd91d-251d-470a-a062-fa1922dfa9a8',
      'e95d9882-251d-470a-a062-fa1922dfa9a8',
    ]

    const device = await selectStationBoard(bt, discoveryMode, optionalServices, options?.station)

    if (!device.gatt) {
      throw new Error('Selected device does not expose a Bluetooth GATT server.')
    }

    let server = await device.gatt.connect()
    try {
      let service: WebBleService
      try {
        service = await server.getPrimaryService(MICROBIT_UART_SERVICE_UUID)
      } catch (error) {
        // Retry only a dropped link during initial discovery, never a missing service or denied permission.
        if (server.connected || !(error instanceof Error) || !/disconnected/i.test(error.message)) throw error
        await new Promise(resolve => setTimeout(resolve, 500))
        server = await device.gatt.connect()
        service = await server.getPrimaryService(MICROBIT_UART_SERVICE_UUID)
      }
      return await this.openUart(server, device, discoveryMode, service)
    } catch (error) {
      if (server.connected) server.disconnect()
      throw error
    }
  }

  private async openUart(server: WebBleServer, device: WebBleDevice, discoveryMode: BleDiscoveryMode, uartService: WebBleService): Promise<BleUartConnection> {
    const txChar = await uartService.getCharacteristic(MICROBIT_UART_TX_CHARACTERISTIC_UUID)
    const rxChar = await uartService.getCharacteristic(MICROBIT_UART_RX_CHARACTERISTIC_UUID)
    const gattProfile = await enumerateGattProfile(server, device, discoveryMode, txChar, rxChar)

    const receiveListeners = new Set<(chunk: Uint8Array | string) => void>()
    const disconnectListeners = new Set<() => void>()

    let closed = false

    const handleCharacteristicValue = (event: Event) => {
      if (closed) return
      const target = event.target as { value?: DataView } | null
      const view = target?.value
      if (!view || view.byteLength === 0) return
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength)
      for (const listener of receiveListeners) {
        listener(new Uint8Array(bytes))
      }
    }

    const handleGattDisconnected = () => {
      if (closed) return
      closed = true
      for (const listener of disconnectListeners) {
        listener()
      }
    }

    txChar.addEventListener('characteristicvaluechanged', handleCharacteristicValue)
    device.addEventListener('gattserverdisconnected', handleGattDisconnected)
    try { await txChar.startNotifications() } catch (error) {
      txChar.removeEventListener('characteristicvaluechanged', handleCharacteristicValue)
      device.removeEventListener('gattserverdisconnected', handleGattDisconnected)
      throw error
    }

    const writeChunk = async (chunk: Uint8Array): Promise<void> => {
      const buf = new ArrayBuffer(chunk.byteLength)
      new Uint8Array(buf).set(chunk)
      if (rxChar.properties?.writeWithoutResponse && rxChar.writeValueWithoutResponse) {
        await rxChar.writeValueWithoutResponse(buf)
      } else if (rxChar.writeValueWithResponse) {
        await rxChar.writeValueWithResponse(buf)
      } else if (rxChar.writeValueWithoutResponse) {
        await rxChar.writeValueWithoutResponse(buf)
      } else if (rxChar.writeValue) {
        await rxChar.writeValue(buf)
      } else {
        throw new Error('micro:bit UART RX characteristic is not writable.')
      }
    }

    const queue = new UartWriteQueue(writeChunk, () => !closed && server.connected)
    return {
      deviceId: device.id,
      deviceName: device.name ?? 'BBC micro:bit',
      gattProfile,
      writeLine: queue.writeLine,
      onReceive: (listener: (chunk: Uint8Array | string) => void) => {
        receiveListeners.add(listener)
        return () => receiveListeners.delete(listener)
      },
      onDisconnect: (listener: () => void) => {
        disconnectListeners.add(listener)
        return () => disconnectListeners.delete(listener)
      },
      disconnect: async () => {
        if (closed) return
        closed = true
        txChar.removeEventListener('characteristicvaluechanged', handleCharacteristicValue)
        device.removeEventListener('gattserverdisconnected', handleGattDisconnected)
        try {
          await txChar.stopNotifications?.()
        } catch {
          // Ignore teardown error if peripheral already disconnected
        }
        if (server.connected) {
          server.disconnect()
        }
        receiveListeners.clear()
        disconnectListeners.clear()
      },
    }
  }
}

/** One complete command per ATT write. A partial UART prefix could swallow STOP. */
export class UartWriteQueue {
  private pending: Array<{
    line: string
    dispatch: () => Promise<void>
    cancel: () => void
  }> = []
  private busy = false

  constructor(
    private write: (chunk: Uint8Array) => Promise<void>,
    private connected: () => boolean,
  ) {}

  writeLine = (line: string, authorize = () => true): Promise<void> => {
    const chunks = chunkUartPayload(line)
    if (chunks.length !== 1 || /[\r\n]/.test(line.replace(/\n$/, ''))) {
      return Promise.reject(new Error('UART requires one atomic command of at most 20 bytes.'))
    }
    const stop = line === 'X\n'
    const disarm = line === 'W,0\n'
    if (stop || disarm) {
      this.pending = this.pending.filter(job => {
        if (job.line === 'X\n' || job.line === 'W,0\n') return true
        if (!stop && !/^(L,|M,|W,1|P,)/.test(job.line)) return true
        job.cancel()
        return false
      })
    }
    return new Promise<void>((resolve, reject) => {
      const cancel = () => reject(new Error('UART dispatch cancelled'))
      const dispatch = async () => {
        try {
          if (!this.connected() || !authorize()) return cancel()
          await this.write(chunks[0]!)
          resolve()
        } catch (error) {
          reject(error)
        }
      }
      const index = stop ? 0 : disarm ? this.pending.filter(j => j.line === 'X\n').length : this.pending.length
      this.pending.splice(index, 0, { line, dispatch, cancel })
      void this.drain()
    })
  }

  private async drain() {
    if (this.busy) return
    this.busy = true
    while (this.pending.length) await this.pending.shift()!.dispatch()
    this.busy = false
  }
}
