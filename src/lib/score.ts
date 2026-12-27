// -----------------------------------------------------------------------------
// Scoring.
//
// A solve is worth three stacked bonuses:
//   • guess  — fewer guesses = more points (first try is worth the most)
//   • time   — faster solve = more points (smooth exponential decay, never < 0)
//   • length — longer words are harder, so they earn a small bonus
// A loss scores 0.
// -----------------------------------------------------------------------------

export interface ScoreBreakdown {
  guess: number
  time: number
  length: number
  total: number
}

// Points by number of guesses used (index = attempts - 1). First try highest.
const GUESS_POINTS = [1000, 750, 550, 400, 275, 175]

// How quickly the time bonus decays. At 0s → full bonus; ~31s → half; ~45s → ~37%.
const TIME_MAX = 500
const TIME_TAU = 45

export function computeScore(
  attempts: number,
  elapsedMs: number,
  wordLength: number,
): ScoreBreakdown {
  const i = Math.min(Math.max(attempts, 1), GUESS_POINTS.length) - 1
  const guess = GUESS_POINTS[i]

  const seconds = Math.max(0, elapsedMs) / 1000
  const time = Math.round(TIME_MAX * Math.exp(-seconds / TIME_TAU))

  const length = Math.max(0, wordLength - 4) * 30

  return { guess, time, length, total: guess + time + length }
}

/** Formats a raw score with a thin-space thousands separator. */
export function formatScore(n: number): string {
  return n.toLocaleString('az')
}

/** mm:ss for a duration in ms (used in the score summary / share). */
export function formatDuration(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
