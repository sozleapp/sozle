import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}
interface State {
  failed: boolean
}

/**
 * Last-resort safety net: if anything throws while rendering the app, show a
 * calm "reload" screen instead of a blank white page that would otherwise keep
 * re-crashing on every visit. Keeps a single bad state from making the whole
 * site look broken.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    // Surface it in the console for debugging; never rethrow.
    console.error('Sözlə crashed:', error)
  }

  private reset = () => {
    // Clear any potentially-corrupt saved state, then reload fresh.
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('sozle:'))
        .forEach((k) => localStorage.removeItem(k))
    } catch {
      /* ignore */
    }
    window.location.reload()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash">
        <div className="crash__card">
          <a className="crash__logo" href="/" aria-label="Sözlə ana səhifəsi">Sözlə</a>
          <p className="crash__msg">Nəsə səhv getdi.</p>
          <button className="btn btn--primary" onClick={this.reset}>
            Yenidən başlat
          </button>
        </div>
      </div>
    )
  }
}
