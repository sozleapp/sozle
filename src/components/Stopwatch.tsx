import { memo, useEffect, useRef, useState } from 'react'

interface StopwatchProps {
  startedAt: number
  running: boolean
  frozenMs: number | null
}

function format(ms: number): { main: string; cs: string } {
  const clamped = Math.max(0, ms)
  const totalCs = Math.floor(clamped / 10)
  const cs = totalCs % 100
  const totalSec = Math.floor(clamped / 1000)
  const s = totalSec % 60
  const m = Math.floor(totalSec / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return { main: `${m}:${pad(s)}`, cs: pad(cs) }
}

function StopwatchComponent({ startedAt, running, frozenMs }: StopwatchProps) {
  const [ms, setMs] = useState(0)
  const rafRef = useRef(0)

  const lastRef = useRef(0)
  useEffect(() => {
    if (!running || !startedAt) return
    const sync = () => {
      lastRef.current = Date.now()
      setMs(lastRef.current - startedAt)
    }
    sync()
    // Update the display at ~20 fps, not every frame: 60 fps setState+repaint
    // for the whole game was a constant main-thread drain (felt laggy on
    // phones, and next to the ad scripts). The rAF callback itself is a cheap
    // time check; only the state update — which triggers a paint — is throttled.
    const tick = () => {
      const now = Date.now()
      if (now - lastRef.current >= 50) {
        lastRef.current = now
        setMs(now - startedAt)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', sync)
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafRef.current)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', sync)
    }
  }, [running, startedAt])

  const shown = running ? ms : frozenMs ?? 0
  const { main, cs } = format(shown)
  const done = !running && frozenMs != null

  const cls = ['stopwatch']
  if (running && startedAt) cls.push('stopwatch--running')
  if (done) cls.push('stopwatch--done')

  return (
    <div className={cls.join(' ')} role="timer" aria-label="Xronometr">
      <span className="stopwatch__dot" aria-hidden="true" />
      <span className="stopwatch__time">
        {main}
        <span className="stopwatch__cs">.{cs}</span>
      </span>
    </div>
  )
}

export const Stopwatch = memo(StopwatchComponent)
