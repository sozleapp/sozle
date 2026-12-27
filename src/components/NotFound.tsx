import { useEffect } from 'react'
import { LogoMark } from './LogoMark'

// Shown for any unknown path (the Vercel SPA rewrite serves index.html for
// everything, so unknown routes land here). Azerbaijani 404.
export function NotFound() {
  useEffect(() => {
    document.title = '404 — Sözlə'
  }, [])
  return (
    <div className="notfound">
      <div className="notfound__card">
        <a className="notfound__logo" href="/" aria-label="Sözlə ana səhifəsi">
          <span className="brand__mark"><LogoMark /></span>
          <span>Sözlə</span>
        </a>
        <div className="notfound__code">404</div>
        <p className="notfound__msg">Belə səhifə tapılmadı.</p>
        <a className="btn btn--primary" href="/">
          Ana səhifəyə qayıt
        </a>
      </div>
    </div>
  )
}
