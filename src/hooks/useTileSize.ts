import { useLayoutEffect, useRef, useState } from 'react'

const GAP = 7
const MIN_TILE = 18
const MAX_TILE = 78

/**
 * Measures the board's available area and returns an integer tile size that
 * makes the grid fit both horizontally and vertically — so the whole board is
 * always visible without scrolling, on phones (incl. landscape), tablets and
 * desktops alike. Recomputes on container resize and orientation change.
 */
export function useTileSize(cols: number, rows: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(56)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      if (!w || !h) return
      const byWidth = (w - (cols - 1) * GAP) / cols
      const byHeight = (h - (rows - 1) * GAP) / rows
      const phoneCap = window.innerWidth <= 360 ? 45 : window.innerWidth <= 430 ? 48 : MAX_TILE
      const next = Math.max(MIN_TILE, Math.min(phoneCap, Math.floor(Math.min(byWidth, byHeight))))
      setSize((prev) => (prev === next ? prev : next))
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener('orientationchange', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('orientationchange', measure)
    }
  }, [cols, rows])

  return { ref, size }
}
