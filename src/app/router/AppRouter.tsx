import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@/features/shell/AppShell'
import { LoadingScreen } from '@/common/components/LoadingScreen'

const HomePage = lazy(() => import('@/features/home/HomePage'))
const SignalLabPage = lazy(() => import('@/features/signal-lab/SignalLabPage'))
const GameStudio = lazy(() => import('@/features/game-studio/GameStudio'))
const CodeStudioPage = lazy(() => import('@/features/code-studio/CodeStudioPage'))
const SimulatorPage = lazy(() => import('@/features/simulator/SimulatorPage'))
const DevicesPage = lazy(() => import('@/features/devices/DevicesPage'))
const ExperimentsPage = lazy(() => import('@/features/experiments/ExperimentsPage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))
const HelpPage = lazy(() => import('@/features/help/HelpPage'))

export function AppRouter() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="signal-lab" element={<SignalLabPage />} />
          <Route path="game-studio" element={<GameStudio />} />
          <Route path="code-studio" element={<CodeStudioPage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="devices" element={<DevicesPage simulation={mode => <SignalLabPage key={mode} simulation={mode} />} />} />
          <Route path="experiments" element={<ExperimentsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
