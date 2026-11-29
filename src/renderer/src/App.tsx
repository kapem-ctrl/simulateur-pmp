import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, type AppInfo, type AppSettings, type PracticeFilter } from '@shared/api'
import type { ExamState } from '@shared/examEngine'
import { api } from './api'
import { AgileMode } from './screens/AgileMode'
import { Dashboard } from './screens/Dashboard'
import { EvmSeries } from './screens/EvmSeries'
import { ExamRunner } from './screens/ExamRunner'
import { Home } from './screens/Home'
import { History } from './screens/History'
import { Practice } from './screens/Practice'
import { Report } from './screens/Report'
import { ReviewErrors } from './screens/ReviewErrors'
import { Settings } from './screens/Settings'

export type Route =
  | { name: 'home' }
  | { name: 'exam'; state: ExamState }
  | { name: 'report'; id: string; tab?: 'results' | 'correction' }
  | { name: 'practice'; filter?: PracticeFilter }
  | { name: 'dashboard' }
  | { name: 'review' }
  | { name: 'evm' }
  | { name: 'agile' }
  | { name: 'history' }
  | { name: 'settings' }

interface AppContextValue {
  settings: AppSettings
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  info: AppInfo | null
  navigate: (r: Route) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('AppContext manquant')
  return ctx
}

function applyTheme(settings: AppSettings) {
  const root = document.documentElement
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.dataset.theme = dark ? 'dark' : 'light'
  root.style.fontSize = `${Math.max(16, settings.fontSize)}px`
}

export function App() {
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    api.settings.get().then(setSettings)
    api.app.info().then(setInfo)
  }, [])

  useEffect(() => {
    applyTheme(settings)
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme(settings)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [settings])

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings(await api.settings.set(patch))
  }, [])

  const navigate = useCallback((r: Route) => {
    setRoute(r)
    window.scrollTo(0, 0)
  }, [])

  // WCAG 2.4.3 : au changement d'écran, le focus va sur le titre principal
  useEffect(() => {
    if (route.name === 'exam') return
    let tries = 0
    const id = window.setInterval(() => {
      const h1 = document.querySelector<HTMLElement>('main h1, h1')
      if (!h1 && ++tries < 40) return
      window.clearInterval(id)
      if (!h1) return
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1')
      h1.focus({ preventScroll: true })
    }, 50)
    return () => window.clearInterval(id)
  }, [route])

  return (
    <AppContext.Provider value={{ settings, updateSettings, info, navigate }}>
      {route.name === 'home' && <Home />}
      {route.name === 'exam' && <ExamRunner key={route.state.sessionId} initial={route.state} />}
      {route.name === 'report' && <Report id={route.id} initialTab={route.tab ?? 'results'} />}
      {route.name === 'practice' && <Practice initialFilter={route.filter} />}
      {route.name === 'dashboard' && <Dashboard />}
      {route.name === 'review' && <ReviewErrors />}
      {route.name === 'evm' && <EvmSeries />}
      {route.name === 'agile' && <AgileMode />}
      {route.name === 'history' && <History />}
      {route.name === 'settings' && <Settings />}
    </AppContext.Provider>
  )
}
