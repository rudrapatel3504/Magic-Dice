import { createRoot } from 'react-dom/client'
import { useEffect, useSyncExternalStore } from 'react'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import './style.css'
import './panel.css'
import { loadSettings } from './store/settings'
import { Session } from './engine/session'
import { Stage } from './components/Stage'
import { Pin } from './components/Pin'
import { Dashboard } from './components/Dashboard'
import { wakeLock } from './input/devices'

const game = new Session(loadSettings())
function App() {
  useSyncExternalStore(game.subscribe, game.snapshot)
  useEffect(() => {
    if (game.settings.awake) return wakeLock()
  }, [game.settings.awake])
  if (game.panel === 'pin') return <Pin game={game} />
  if (game.panel === 'settings') return <Dashboard game={game} />
  return <Stage game={game} />
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) void reg.update().catch(() => {})
      })
    })
    .catch(() => {})
}
