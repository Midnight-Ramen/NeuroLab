export type SignalSourceType =
  | 'synthetic-eeg'
  | 'synthetic-emg'
  | 'brainbit'
  | 'spikerbit'
  | 'none'

export type OutputDeviceType =
  | 'virtual-led'
  | 'virtual-servo'
  | 'spikerbit-servo'
  | 'hummingbird'
  | 'finch'
  | 'microbit'
  | 'esp32'
  | 'aihand'
  | 'none'

export interface ProjectConfig {
  signalSource: SignalSourceType
  outputDevice: OutputDeviceType
  stationId?: string
}

export interface Project {
  version: 1
  id: string
  name: string
  createdAt: string   // ISO 8601
  updatedAt: string   // ISO 8601
  config: ProjectConfig
  /** Legacy key: versioned Code Studio JSON, or empty for a new project. */
  programXml: string
}
