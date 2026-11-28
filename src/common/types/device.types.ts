export type DeviceStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'simulated'
  | 'planned'

export type DeviceCategory = 'input' | 'output'

export interface DeviceInfo {
  id: string
  name: string
  category: DeviceCategory
  status: DeviceStatus
  description: string
  /** If true, real hardware cannot be connected in the current phase */
  isPhysical: boolean
  /** Phase in which hardware support is planned (if not yet available) */
  availablePhase?: number
}
