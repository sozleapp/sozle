// -----------------------------------------------------------------------------
// Anonymous leaderboard. Every WIN posts an anonymous result (no names, no ids);
// the board shows aggregate bests/averages per (length, mode). Backed by
// Supabase when configured (submit_score / leaderboard_stats RPCs, raw rows
// never exposed), else a localStorage fallback that aggregates this device's
// own games so the modal still works in local mode.
// -----------------------------------------------------------------------------

import { supabaseConfigured, supabaseRpc } from './overrides'
import type { Mode } from '../hooks/useGame'

export type LbMode = Mode

export interface LeaderboardStats {
  plays: number
  bestTimeMs: number | null
  bestScore: number | null
  avgTimeMs: number | null
  avgAttempts: number | null
}

const LS_SCORES = 'sozle:scores:v1'

interface LocalScore {
  length: number
  mode: LbMode
  attempts: number
  elapsedMs: number
  score: number
}

/** Record a winning result (fire-and-forget; never disrupts play). */
export async function submitScore(s: LocalScore): Promise<void> {
  if (!supabaseConfigured()) {
    appendLocal(s)
    return
  }
  try {
    await supabaseRpc<void>('submit_score', {
      p_length: s.length,
      p_mode: s.mode,
      p_attempts: s.attempts,
      p_elapsed_ms: Math.round(s.elapsedMs),
      p_score: s.score,
    })
  } catch {
    /* best-effort */
  }
  // Keep a local copy too, so the board isn't empty offline.
  appendLocal(s)
}

/** Aggregate stats for a length + mode. */
export async function fetchLeaderboard(length: number, mode: LbMode): Promise<LeaderboardStats> {
  if (supabaseConfigured()) {
    try {
      const raw = await supabaseRpc<{
        plays: number
        best_time_ms: number | null
        best_score: number | null
        avg_time_ms: number | null
        avg_attempts: number | null
      }>('leaderboard_stats', { p_length: length, p_mode: mode })
      return {
        plays: raw?.plays ?? 0,
        bestTimeMs: raw?.best_time_ms ?? null,
        bestScore: raw?.best_score ?? null,
        avgTimeMs: raw?.avg_time_ms ?? null,
        avgAttempts: raw?.avg_attempts ?? null,
      }
    } catch {
      /* fall through to local */
    }
  }
  return aggregateLocal(length, mode)
}

/** Whether the board is global (Supabase) or just this device (local). */
export function isGlobalLeaderboard(): boolean {
  return supabaseConfigured()
}

// ---- localStorage fallback --------------------------------------------------

function readLocal(): LocalScore[] {
  try {
    return JSON.parse(localStorage.getItem(LS_SCORES) || '[]') as LocalScore[]
  } catch {
    return []
  }
}

function appendLocal(s: LocalScore): void {
  try {
    const all = readLocal()
    all.push(s)
    // Cap so this can't grow without bound.
    localStorage.setItem(LS_SCORES, JSON.stringify(all.slice(-2000)))
  } catch {
    /* ignore */
  }
}

function aggregateLocal(length: number, mode: LbMode): LeaderboardStats {
  const rows = readLocal().filter((r) => r.length === length && r.mode === mode)
  if (rows.length === 0) {
    return { plays: 0, bestTimeMs: null, bestScore: null, avgTimeMs: null, avgAttempts: null }
  }
  const bestTimeMs = Math.min(...rows.map((r) => r.elapsedMs))
  const bestScore = Math.max(...rows.map((r) => r.score))
  const avgTimeMs = Math.round(rows.reduce((a, r) => a + r.elapsedMs, 0) / rows.length)
  const avgAttempts = Math.round((rows.reduce((a, r) => a + r.attempts, 0) / rows.length) * 100) / 100
  return { plays: rows.length, bestTimeMs, bestScore, avgTimeMs, avgAttempts }
}
