// -----------------------------------------------------------------------------
// Render the result grid to a PNG on a <canvas>, so players can share a nice
// image (not just emoji text). Colours mirror the in-game tiles.
// -----------------------------------------------------------------------------

import { evaluateGuess } from './game'

export interface ShareImageOpts {
  guesses: string[]
  answer: string
  title: string // e.g. "Sözlə · #929"
  subtitle: string // e.g. "5 hərf · 4/6 · ⏱ 0:42 · ⭐ 1200"
  theme: 'light' | 'dark'
}

const COLORS = {
  dark: { bg: '#0f172a', panel: '#131c30', text: '#e2e8f0', sub: '#93a1c0', empty: '#24314a' },
  light: { bg: '#eef2f8', panel: '#ffffff', text: '#1e293b', sub: '#5a6b86', empty: '#c7d0df' },
}
const CORRECT = '#10b981'
const PRESENT = '#eab308'
const ABSENT_D = '#3b4b6b'
const ABSENT_L = '#94a3b8'

/** Draws the grid and returns a PNG blob (null if canvas is unavailable). */
export async function renderShareImage(o: ShareImageOpts): Promise<Blob | null> {
  const c = COLORS[o.theme]
  const cols = [...(o.guesses[0] ?? o.answer)].length || 5
  const rows = o.guesses.length || 1

  const pad = 56
  const tile = 96
  const gap = 12
  const headH = 150
  const footH = 70
  const gridW = cols * tile + (cols - 1) * gap
  const W = Math.max(gridW + pad * 2, 640)
  const H = headH + rows * tile + (rows - 1) * gap + footH + pad

  const canvas = document.createElement('canvas')
  // Keep small/normal cards retina-sharp, but cap very wide long-word cards so
  // 10–12-letter results do not allocate a multi-megapixel bitmap on phones.
  const scale = Math.max(1, Math.min(2, 1600 / W, 2000 / H))
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  ctx.scale(scale, scale)
  const evaluated = o.guesses.map((guess) => evaluateGuess(guess, o.answer))

  // Background
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, W, H)

  // Header
  ctx.textAlign = 'center'
  ctx.fillStyle = c.text
  ctx.font = '800 46px system-ui, sans-serif'
  ctx.fillText(o.title, W / 2, 78)
  ctx.fillStyle = c.sub
  ctx.font = '600 26px system-ui, sans-serif'
  ctx.fillText(o.subtitle, W / 2, 118)

  // Grid
  const absent = o.theme === 'dark' ? ABSENT_D : ABSENT_L
  const startX = (W - gridW) / 2
  const startY = headH
  for (let r = 0; r < rows; r++) {
    const ev = evaluated[r] ?? []
    for (let col = 0; col < cols; col++) {
      const st = ev[col]?.state
      const x = startX + col * (tile + gap)
      const y = startY + r * (tile + gap)
      ctx.fillStyle = st === 'correct' ? CORRECT : st === 'present' ? PRESENT : absent
      roundRect(ctx, x, y, tile, tile, 14)
      ctx.fill()
    }
  }

  // Footer
  ctx.fillStyle = c.sub
  ctx.font = '600 24px system-ui, sans-serif'
  ctx.fillText('sozle.vercel.app', W / 2, H - 34)

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
}

/** Render a short colour-only replay video. Letters stay hidden so sharing it
 * never spoils the answer. */
export async function renderReplayVideo(o: ShareImageOpts): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  // 4:5 social card at 540p: crisp on phones while materially cheaper than the
  // old 720p/30fps/3Mbps recorder (fewer pixels, frames and encoded bytes).
  canvas.width = 540
  canvas.height = 675
  const ctx = canvas.getContext('2d', { alpha: false })
  const capture = (canvas as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream }).captureStream
  if (!ctx || !capture || typeof MediaRecorder === 'undefined') return null

  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']
  const mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type))
  if (!mimeType) return null
  const fps = 24
  const stream = capture.call(canvas, fps)
  const chunks: BlobPart[] = []
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_600_000 })
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data)

  const rows = o.guesses.map((guess) => evaluateGuess(guess, o.answer))
  const cols = [...(o.guesses[0] ?? o.answer)].length || 5
  const rowInterval = 500
  const duration = 700 + rows.length * rowInterval + 700
  const tile = Math.min(64, Math.floor((440 - (cols - 1) * 8) / cols))
  const gap = 8
  const gridWidth = cols * tile + (cols - 1) * gap
  const gridX = (canvas.width - gridWidth) / 2
  const colours = COLORS[o.theme]
  const absent = o.theme === 'dark' ? ABSENT_D : ABSENT_L

  const draw = (elapsed: number) => {
    const revealProgress = Math.max(0, elapsed - 520)
    ctx.fillStyle = colours.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const glow = ctx.createRadialGradient(450, 30, 0, 450, 30, 325)
    glow.addColorStop(0, o.theme === 'dark' ? 'rgba(16,185,129,.20)' : 'rgba(16,185,129,.16)')
    glow.addColorStop(1, 'rgba(16,185,129,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.textAlign = 'center'
    ctx.fillStyle = colours.text
    ctx.font = '900 38px system-ui, sans-serif'
    ctx.fillText('Sözlə', canvas.width / 2, 66)
    ctx.fillStyle = colours.sub
    ctx.font = '650 18px system-ui, sans-serif'
    ctx.fillText(o.subtitle, canvas.width / 2, 98)

    const totalGridHeight = rows.length * tile + Math.max(0, rows.length - 1) * gap
    const startY = Math.max(138, (canvas.height - totalGridHeight) / 2 - 8)
    rows.forEach((row, rowIndex) => {
      row.forEach((cell, colIndex) => {
        const revealAt = rowIndex * rowInterval + colIndex * 55
        const shown = revealProgress >= revealAt
        const scale = shown ? Math.min(1, 0.8 + (revealProgress - revealAt) / 500) : 0.82
        const x = gridX + colIndex * (tile + gap) + tile * (1 - scale) / 2
        const y = startY + rowIndex * (tile + gap) + tile * (1 - scale) / 2
        ctx.globalAlpha = shown ? Math.min(1, (revealProgress - revealAt) / 180) : 0.13
        ctx.fillStyle = shown
          ? cell.state === 'correct' ? CORRECT : cell.state === 'present' ? PRESENT : absent
          : colours.empty
        roundRect(ctx, x, y, tile * scale, tile * scale, 14)
        ctx.fill()
      })
    })
    ctx.globalAlpha = 1
    ctx.fillStyle = colours.sub
    ctx.font = '650 17px system-ui, sans-serif'
    ctx.fillText('sozle.vercel.app', canvas.width / 2, canvas.height - 34)
  }

  return new Promise((resolve) => {
    const start = performance.now()
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop())
      resolve(chunks.length ? new Blob(chunks, { type: mimeType }) : null)
    }
    recorder.onerror = () => {
      stream.getTracks().forEach((track) => track.stop())
      resolve(null)
    }
    recorder.start(100)
    let lastDraw = -Infinity
    const frameInterval = 1000 / fps
    const frame = (now: number) => {
      const elapsed = now - start
      // requestAnimationFrame can run at 60–120Hz; draw only the 24 frames per
      // second the recorder can consume to avoid wasting CPU and battery.
      if (now - lastDraw >= frameInterval || elapsed >= duration) {
        draw(Math.min(elapsed, duration))
        lastDraw = now
      }
      if (elapsed < duration) requestAnimationFrame(frame)
      else if (recorder.state !== 'inactive') recorder.stop()
    }
    requestAnimationFrame(frame)
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
