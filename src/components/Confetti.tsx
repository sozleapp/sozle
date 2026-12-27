import { useEffect, useRef } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  rot: number
  vrot: number
  shape: number
}

const COLORS = ['#34d399', '#22d3ee', '#a78bfa', '#fbbf24', '#f472b6', '#60a5fa']

/**
 * Lightweight canvas confetti burst. Renders for ~2.4s then unmounts itself via
 * the `onDone` callback. No dependencies — just requestAnimationFrame + gravity.
 */
export function Confetti({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const W = window.innerWidth
    const H = window.innerHeight
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.scale(dpr, dpr)

    const count = Math.min(180, Math.floor(W / 4))
    const particles: Particle[] = []
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0
      particles.push({
        x: fromLeft ? W * 0.15 : W * 0.85,
        y: H * 0.35,
        vx: (fromLeft ? 1 : -1) * (Math.random() * 6 + 2),
        vy: -(Math.random() * 11 + 8),
        size: Math.random() * 8 + 5,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.3,
        shape: (Math.random() * 2) | 0,
      })
    }

    let raf = 0
    const start = performance.now()
    const gravity = 0.32
    const drag = 0.992

    const tick = (now: number) => {
      const elapsed = now - start
      ctx.clearRect(0, 0, W, H)
      for (const p of particles) {
        p.vx *= drag
        p.vy = p.vy * drag + gravity
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vrot
        const alpha = Math.max(0, 1 - elapsed / 2400)
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        if (p.shape === 0) {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6)
        } else {
          ctx.beginPath()
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }
      if (elapsed < 2400) {
        raf = requestAnimationFrame(tick)
      } else {
        ctx.clearRect(0, 0, W, H)
        onDone()
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  return <canvas ref={ref} className="confetti" aria-hidden="true" />
}
