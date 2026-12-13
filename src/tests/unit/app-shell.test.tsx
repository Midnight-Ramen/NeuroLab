import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AppProviders } from '@/app/providers/AppProviders'
import { AppRouter } from '@/app/router/AppRouter'
import { safetyManager } from '@/services/safety/SafetyManager'
import { projectStorage } from '@/services/project/ProjectStorage'
import { signalRuntime } from '@/services/signals/SignalRuntime'
import { waitFor, within } from '@testing-library/react'

function renderApp(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </MemoryRouter>,
  )
}

describe('NeuroLab Application Shell', () => {
  beforeEach(() => {
    safetyManager.resetForTests()
    projectStorage.clear()
  })

  it('renders Home landing page without requiring hardware', async () => {
    renderApp('/')
    expect(
      await screen.findByText('What will you explore?', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Emergency stop/i })).toBeInTheDocument()
  })

  it('engages STOP latch and displays safety alert banner when STOP is clicked', async () => {
    renderApp('/')
    const stopBtn = await screen.findByRole('button', { name: /Emergency stop/i }, { timeout: 5000 })
    fireEvent.click(stopBtn)
    expect(screen.getByRole('alert')).toHaveTextContent(/Emergency STOP active/i)
    expect(screen.getByRole('button', { name: /Safety stopped/i })).toBeInTheDocument()

    // Explicit reset restores safe inactive state
    fireEvent.click(screen.getByRole('button', { name: /Safety stopped/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('labels synthetic preview data clearly in Signal Lab', async () => {
    renderApp('/signal-lab')
    expect(
      await screen.findByText(/Synthetic preview data only/i, {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  })

  it('renders Devices page with BrainBit & Spiker:bit and no Neurosity or MyoWare', async () => {
    renderApp('/devices')
    expect(
      await screen.findByText('BrainBit', {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Spiker:bit')).toBeInTheDocument()
    expect(screen.getByText('Hummingbird')).toBeInTheDocument()
    expect(screen.getByText('Finch')).toBeInTheDocument()
    expect(screen.queryByText(/Onboard Servo|Hiwonder|ESP32|micro:bit V2|Virtual Devices/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Neurosity/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/MyoWare/i)).not.toBeInTheDocument()
  })

  it('uses the calibration target quality even when the workspace EEG signal is poor', async () => {
    const canvas = vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null)
    renderApp('/signal-lab')
    fireEvent.click(await screen.findByRole('button',{name:/Run Calibration Wizard/i}))
    const modal = within(screen.getByRole('dialog'))
    try {
      signalRuntime.eeg.updateConfig({artifactMode:'loose-contact'})
      await waitFor(()=>expect(modal.getByRole('button',{name:/Capture Rest Baseline/i})).toBeDisabled())
      fireEvent.click(modal.getByRole('tab',{name:/EMG Muscle Calibration/i}))
      await waitFor(()=>expect(modal.getByRole('button',{name:/Capture Rest Baseline/i})).toBeEnabled())
    } finally { signalRuntime.eeg.updateConfig({artifactMode:'none'}); canvas.mockRestore() }
  })
})
