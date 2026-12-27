import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { NotFound } from './components/NotFound'
import { prefetchDictionaryForOffline, warmConfig } from './lib/dictionary'
import { warmSchedule } from './lib/schedule'
import { loadSettings } from './lib/storage'
import './index.css'

// Tiny path-based routing. Static legal pages (/privacy.html, /terms.html) are real HTML
// files served directly by the host, so they never reach this code. Here we
// only distinguish: the game (/), the admin panel (/admin), or a 404.
const path = window.location.pathname.replace(/\/+$/, '') || '/'
const Admin = lazy(() => import('./admin/Admin'))
const isAdmin = path.endsWith('/admin')
const isHome = path === '/' || path === '/index.html'

// Apply the saved appearance before React paints. This keeps the game, admin
// and fallback pages on one theme and prevents a dark flash on light profiles.
const initialSettings = loadSettings()
document.documentElement.dataset.theme = initialSettings.theme
document.documentElement.dataset.contrast = initialSettings.highContrast ? 'high' : 'normal'
document.documentElement.style.colorScheme = initialSettings.theme
document.documentElement.lang = initialSettings.lang

// Performance: fire the two tiny Supabase config fetches the moment the JS
// evaluates, so their round-trip overlaps React's first render. The heavy
// dictionary chunk deliberately waits until AFTER first paint (useGame kicks
// it off on mount) — downloading ~0.5 MB in parallel with the main bundle
// starved first paint on slow connections.
if (!isAdmin) {
  warmConfig()
  void warmSchedule()
}

// Instant repeat visits + offline play: cache hashed assets & the app shell.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').then(async () => {
      await navigator.serviceWorker.ready
      const warmOfflinePlay = () => {
        if (navigator.onLine) void prefetchDictionaryForOffline()
      }
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(warmOfflinePlay, { timeout: 8000 })
      } else {
        globalThis.setTimeout(warmOfflinePlay, 2500)
      }
      window.addEventListener('online', warmOfflinePlay, { once: true })
    }).catch(() => {
      /* unsupported / blocked — the site works fine without it */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {isAdmin ? (
        <Suspense fallback={null}>
          <Admin />
        </Suspense>
      ) : isHome ? (
        <App />
      ) : (
        <NotFound />
      )}
    </ErrorBoundary>
  </StrictMode>,
)
