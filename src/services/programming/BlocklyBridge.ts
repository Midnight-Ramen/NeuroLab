import type { OutputCommand } from '@/services/devices/DeviceAdapter'

/**
 * Architectural boundary for Phase 3 Blockly visual programming integration.
 * Google Blockly is intentionally NOT installed in Phase 1 (AGENTS.md Rule 22).
 */

export interface SignalRuleCondition {
  id: string
  signal: 'alpha' | 'beta' | 'theta' | 'emg-rms'
  operator: 'greaterThan' | 'lessThan'
  threshold: number
  minDurationMs: number
}

export interface NeuroLabRule {
  id: string
  name: string
  enabled: boolean
  condition: SignalRuleCondition
  actions: OutputCommand[]
  cooldownMs: number
}

export interface BlocklyBridgeBoundary {
  serializeRules(rules: NeuroLabRule[]): string
  deserializeRules(workspaceXml: string): NeuroLabRule[]
}

export interface RuleEngineBoundary {
  evaluate(rules: NeuroLabRule[], nowMs: number): NeuroLabRule[]
}

export interface ActionEngineBoundary {
  dispatch(rules: NeuroLabRule[]): Promise<void>
  haltAll(): Promise<void>
}

// FUTURE: Phase 3 — Install blockly and implement BlocklyBridge, RuleEngine, ActionEngine
