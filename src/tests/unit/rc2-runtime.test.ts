import { expect, it, vi } from 'vitest'
import { signalRuntime as runtime } from '@/services/signals/SignalRuntime'

it('switches hardware without simultaneous selection, implicit starts or same-source interruptions', () => {
  const emgStop = vi.spyOn(runtime.spikerBit, 'stop').mockResolvedValue()
  const eegStop = vi.spyOn(runtime.brainBit, 'stop').mockResolvedValue()
  const emgStart = vi.spyOn(runtime.spikerBit, 'start')
  const eegStart = vi.spyOn(runtime.brainBit, 'startEeg')
  try {
    runtime.setEmgSource('spikerbit')
    runtime.setEmgSource('spikerbit')
    expect(emgStop).not.toHaveBeenCalled()
    runtime.setEegSource('brainbit')
    runtime.setEegSource('brainbit')
    expect(runtime.getEmgSource()).toBe('synthetic')
    expect(runtime.getEegSource()).toBe('brainbit')
    expect(emgStop).toHaveBeenCalledTimes(1)
    expect(eegStop).not.toHaveBeenCalled()
    runtime.setEmgSource('spikerbit')
    expect(runtime.getEegSource()).toBe('synthetic')
    expect(runtime.getEmgSource()).toBe('spikerbit')
    expect(eegStop).toHaveBeenCalledTimes(1)
    expect(emgStart).not.toHaveBeenCalled()
    expect(eegStart).not.toHaveBeenCalled()
  } finally {
    runtime.setEmgSource('synthetic')
    runtime.setEegSource('synthetic')
    vi.restoreAllMocks()
  }
})
