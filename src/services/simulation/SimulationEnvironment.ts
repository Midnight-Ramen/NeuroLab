/**
 * Simulation environment registry and Phase 8A/8B Three.js integration boundary.
 * Three.js / React Three Fiber are intentionally NOT installed in Phase 1 (AGENTS.md Rule 23).
 */

export type SimulationEnvironmentId =
  | 'virtual-led'
  | 'virtual-servo'
  | 'neuroprosthetics'
  | 'neurofeedback'
  | 'neurohome'
  | 'neurorobotics'
  | 'neurospace'
  | 'neuroaccess'

export interface SimulationEnvironmentDescriptor {
  id: SimulationEnvironmentId
  name: string
  description: string
  implemented: boolean
  targetPhase: string
  requires3D: boolean
}

export interface VirtualLEDState {
  color: 'off' | 'red' | 'green' | 'blue'
  brightness: number // 0..100
  reactivePreview: boolean
}

// FUTURE: Phase 3 — Virtual Servo interactive simulation
// FUTURE: Phase 8A — Three.js / R3F 3D prosthetic hand simulator (prerequisite for Phase 12)
// FUTURE: Phase 8B — Additional 3D simulation environments
