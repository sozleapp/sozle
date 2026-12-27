import { getAnswers, getDefaultAnswers } from './dictionary'
import { scheduledWordFor } from './schedule'

// The daily puzzle rolls over at 12:00 (noon) Azerbaijan time (AZT = UTC+4, no
// DST), so every player worldwide gets the same word each day and it resets at
// Baku noon. A "puzzle day" runs from one 12:00 AZT to the next. We shift each
// instant so that boundary lands on a whole-day mark, then count whole days.
//   noon AZT = 12:00 − 4:00 = 08:00 UTC, so the shift is (AZ_OFFSET − 12h) = −8h.
const DAY_MS = 24 * 60 * 60 * 1000
const AZ_OFFSET_MS = 4 * 60 * 60 * 1000
const RESET_HOUR = 12 // noon AZT
const BOUNDARY_SHIFT_MS = AZ_OFFSET_MS - RESET_HOUR * 60 * 60 * 1000 // −8h
// Public launch sequence: 13 July 2026 is puzzle #1, making 19 July 2026
// puzzle #8. Keeping the epoch explicit makes the number stable everywhere
// (footer, share card and calendar) while the noon-AZT rollover stays intact.
const EPOCH_DAY = Math.floor((Date.UTC(2026, 6, 13) + BOUNDARY_SHIFT_MS) / DAY_MS)

/** Whole puzzle-days since the epoch (boundary at 12:00 AZT). */
export function dayIndex(date = new Date()): number {
  return Math.floor((date.getTime() + BOUNDARY_SHIFT_MS) / DAY_MS) - EPOCH_DAY
}

/**
 * The Azerbaijan calendar date a given puzzle-day belongs to (the date at its
 * 12:00 AZT start), as {year, month, date} — for the streak calendar. Reading
 * the puzzle day directly (not the AZT-midnight date) keeps labels correct
 * across the midnight→noon window where the two would otherwise disagree.
 */
export function dateForDay(day: number): { year: number; month: number; date: number } {
  const startUtc = (EPOCH_DAY + day) * DAY_MS - BOUNDARY_SHIFT_MS
  const az = new Date(startUtc + AZ_OFFSET_MS) // read via getUTC* → AZT wall clock
  return { year: az.getUTCFullYear(), month: az.getUTCMonth(), date: az.getUTCDate() }
}

// A tiny deterministic hash so each (day, length) maps to a stable but
// well-shuffled answer index. mulberry-style integer scramble.
function scramble(n: number): number {
  let h = n >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  h = (h ^ (h >>> 16)) >>> 0
  return h
}

/**
 * The deterministic daily answer for a given length — the SAME word for every
 * player, all day. It's picked from the built-in (bundled) answer pool, which
 * is fixed at build time, so it can't drift with network timing and doesn't
 * shift when the admin approves new words. If the admin has REJECTED the
 * scheduled word, we probe forward deterministically — only that day's word
 * changes, everyone moves to the same replacement.
 */
export function getDailyWord(length: number, date = new Date()): string {
  const pool = getDefaultAnswers(length)
  if (pool.length === 0) return ''
  const puzzleDate = dateForDay(dayIndex(date))
  const dayKey = `${puzzleDate.year}-${String(puzzleDate.month + 1).padStart(2, '0')}-${String(puzzleDate.date).padStart(2, '0')}`
  const scheduled = scheduledWordFor(dayKey, length)
  if (scheduled && getAnswers(length).includes(scheduled)) return scheduled
  const idx = scramble(dayIndex(date) * 101 + length * 7) % pool.length
  const effective = new Set(getAnswers(length))
  for (let i = 0; i < pool.length; i++) {
    const w = pool[(idx + i) % pool.length]
    if (effective.size === 0 || effective.has(w)) return w
  }
  return pool[idx] // every default word rejected (practically impossible)
}

/** Puzzle number shown to the player (1-based). */
export function dailyPuzzleNumber(date = new Date()): number {
  return dayIndex(date) + 1
}

/** Milliseconds until the next 12:00 AZT reset — for the countdown timer. */
export function msUntilTomorrow(date = new Date()): number {
  const shifted = date.getTime() + BOUNDARY_SHIFT_MS
  const nextBoundary = (Math.floor(shifted / DAY_MS) + 1) * DAY_MS
  return nextBoundary - shifted
}

/** A fresh random answer for Unlimited mode. */
export function getRandomWord(length: number): string {
  const answers = getAnswers(length)
  if (answers.length === 0) return ''
  return answers[Math.floor(Math.random() * answers.length)]
}
