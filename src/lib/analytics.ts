// -----------------------------------------------------------------------------
// Anonymous product analytics.
//
// Every device gets a random anonymous session id (no account, no fingerprint,
// no personal data — a uuid in localStorage). Events are fire-and-forget:
// written to Supabase via a sanity-checked RPC when configured, and always
// mirrored into a small local ring buffer so the admin "Analitika" tab works
// in local mode too. Raw events are never publicly readable; the dashboard
// reads only secret-gated aggregates.
//
// Session time needs no special ping events: it's derived server-side as
// max(ts) − min(ts) per (session, day).
// -----------------------------------------------------------------------------

import { supabaseConfigured, supabaseRpc } from './overrides'

const LS_SID = 'sozle:sid:v1'
const LS_EVENTS = 'sozle:events:v1'
const RING_CAP = 1500

export type EventName = 'app_open' | 'game_start' | 'game_end'

export interface GameEndProps {
  mode: string
  len: number
  won: boolean
  attempts: number
  ms: number
  word: string
  gaveup?: boolean
}

interface StoredEvent {
  s: string // session id
  e: EventName
  p: Record<string, unknown>
  t: number // epoch ms
}

/** Stable anonymous id for this browser (created on first use). */
export function sessionId(): string {
  try {
    let id = localStorage.getItem(LS_SID)
    if (!id) {
      id =
        crypto.randomUUID?.() ??
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(LS_SID, id)
    }
    return id
  } catch {
    return 'anon'
  }
}

/** Record one event. Never throws, never blocks gameplay. */
export function track(event: EventName, props: Record<string, unknown> = {}): void {
  const ev: StoredEvent = { s: sessionId(), e: event, p: props, t: Date.now() }
  appendLocal(ev)
  if (supabaseConfigured()) {
    void supabaseRpc<void>('log_event', {
      p_session: ev.s,
      p_event: ev.e,
      p_props: ev.p,
    }).catch(() => {
      /* best-effort */
    })
  }
}

function appendLocal(ev: StoredEvent): void {
  try {
    const all = JSON.parse(localStorage.getItem(LS_EVENTS) || '[]') as StoredEvent[]
    all.push(ev)
    localStorage.setItem(LS_EVENTS, JSON.stringify(all.slice(-RING_CAP)))
  } catch {
    /* ignore */
  }
}

// ---- Aggregates -------------------------------------------------------------

export interface WordStat {
  word: string
  plays: number
  winRate: number // 0..1
  avgTries: number
}

export interface AnalyticsSummary {
  source: 'global' | 'local'
  days: { d: string; plays: number; players: number }[] // oldest → newest, 14d
  totalPlays: number
  distinctPlayers: number
  winRate: number // 0..1
  avgSessionMin: number
  retention: number // 0..1 — sessions seen on 2+ days (14d window)
  hardest: WordStat[]
  easiest: WordStat[]
  mostPlayed: WordStat[]
  failedWords: { word: string; failures: number; plays: number }[]
  modes: { mode: string; plays: number; winRate: number }[]
  funnel: { opens: number; started: number; completed: number; startRate: number; completionRate: number }
}

/** Dashboard data: Supabase aggregate RPC when live, local ring buffer else. */
export async function fetchAnalytics(secret: string): Promise<AnalyticsSummary> {
  if (supabaseConfigured()) {
    const raw = await supabaseRpc<Omit<AnalyticsSummary, 'source'>>('analytics_summary', {
      p_secret: secret,
    })
    return {
      ...raw,
      failedWords: raw.failedWords ?? [],
      modes: raw.modes ?? [],
      funnel: raw.funnel ?? { opens: 0, started: 0, completed: raw.totalPlays ?? 0, startRate: 0, completionRate: 0 },
      source: 'global',
    }
  }
  return { ...aggregateLocal(), source: 'local' }
}

function aggregateLocal(): Omit<AnalyticsSummary, 'source'> {
  let events: StoredEvent[] = []
  try {
    events = JSON.parse(localStorage.getItem(LS_EVENTS) || '[]') as StoredEvent[]
  } catch {
    /* empty */
  }
  const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10)
  const now = Date.now()
  const cutoff = now - 14 * 86400000

  const recent = events.filter((e) => e.t >= cutoff)
  const ends = events.filter((e) => e.e === 'game_end')

  // per-day plays + players
  const byDay = new Map<string, { plays: number; players: Set<string> }>()
  for (let i = 13; i >= 0; i--) {
    byDay.set(dayKey(now - i * 86400000), { plays: 0, players: new Set() })
  }
  for (const e of recent) {
    const k = dayKey(e.t)
    const d = byDay.get(k)
    if (!d) continue
    d.players.add(e.s)
    if (e.e === 'game_end') d.plays++
  }
  const days = [...byDay.entries()].map(([d, v]) => ({
    d,
    plays: v.plays,
    players: v.players.size,
  }))

  // sessions: ACTIVE duration per (session, day). A gap of more than 5 minutes
  // between events counts as idle time and is NOT added — so the average
  // reflects time actually spent playing, not a tab left open all day.
  const IDLE_MS = 5 * 60 * 1000
  const stamps = new Map<string, number[]>()
  const sessionDays = new Map<string, Set<string>>()
  for (const e of recent) {
    const k = `${e.s}|${dayKey(e.t)}`
    if (!stamps.has(k)) stamps.set(k, [])
    stamps.get(k)!.push(e.t)
    if (!sessionDays.has(e.s)) sessionDays.set(e.s, new Set())
    sessionDays.get(e.s)!.add(dayKey(e.t))
  }
  const durations: number[] = []
  for (const ts of stamps.values()) {
    ts.sort((a, b) => a - b)
    let active = 0
    for (let i = 1; i < ts.length; i++) {
      const gap = ts[i] - ts[i - 1]
      if (gap > 0 && gap <= IDLE_MS) active += gap
    }
    if (active > 0) durations.push(active)
  }
  const avgSessionMin = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length / 60000
    : 0
  const returning = [...sessionDays.values()].filter((s) => s.size >= 2).length
  const retention = sessionDays.size ? returning / sessionDays.size : 0

  // per-word stats + a difficulty score (higher = harder): more average tries
  // and a lower win rate both push a word toward "hardest".
  const words = new Map<string, { plays: number; wins: number; tries: number }>()
  for (const e of ends) {
    const w = String((e.p as unknown as GameEndProps).word || '')
    if (!w) continue
    const s = words.get(w) ?? { plays: 0, wins: 0, tries: 0 }
    s.plays++
    if ((e.p as unknown as GameEndProps).won) s.wins++
    s.tries += Number((e.p as unknown as GameEndProps).attempts) || 0
    words.set(w, s)
  }
  const wordStats: WordStat[] = [...words.entries()].map(([word, s]) => ({
    word,
    plays: s.plays,
    winRate: s.plays ? s.wins / s.plays : 0,
    avgTries: s.plays ? s.tries / s.plays : 0,
  }))
  const difficulty = (w: WordStat) => w.avgTries + (1 - w.winRate) * 3
  // Prefer words played at least twice; fall back to all if that's too sparse.
  const eligible = wordStats.filter((w) => w.plays >= 2)
  const pool = eligible.length >= 3 ? eligible : wordStats
  const hardest = [...pool].sort((a, b) => difficulty(b) - difficulty(a) || b.plays - a.plays).slice(0, 8)
  const easiest = [...pool].sort((a, b) => difficulty(a) - difficulty(b) || b.plays - a.plays).slice(0, 8)
  const mostPlayed = [...wordStats].sort((a, b) => b.plays - a.plays).slice(0, 8)
  const failedWords = [...words.entries()]
    .map(([word, s]) => ({ word, failures: s.plays - s.wins, plays: s.plays }))
    .filter((word) => word.failures > 0)
    .sort((a, b) => b.failures - a.failures || b.plays - a.plays)
    .slice(0, 8)

  const modeMap = new Map<string, { plays: number; wins: number }>()
  for (const event of ends) {
    const props = event.p as unknown as GameEndProps
    const mode = String(props.mode || 'unknown')
    const value = modeMap.get(mode) ?? { plays: 0, wins: 0 }
    value.plays++
    if (props.won) value.wins++
    modeMap.set(mode, value)
  }
  const modes = [...modeMap.entries()]
    .map(([mode, value]) => ({ mode, plays: value.plays, winRate: value.plays ? value.wins / value.plays : 0 }))
    .sort((a, b) => b.plays - a.plays)

  const opens = events.filter((event) => event.e === 'app_open').length
  const startedEvents = events.filter((event) => event.e === 'game_start').length
  const completed = ends.length
  const started = Math.max(startedEvents, completed)
  const funnel = {
    opens,
    started,
    completed,
    startRate: opens ? Math.min(1, started / opens) : 0,
    completionRate: started ? Math.min(1, completed / started) : 0,
  }

  const wins = ends.filter((e) => (e.p as unknown as GameEndProps).won).length
  const players = new Set(events.map((e) => e.s))

  return {
    days,
    totalPlays: ends.length,
    distinctPlayers: players.size,
    winRate: ends.length ? wins / ends.length : 0,
    avgSessionMin: Math.round(avgSessionMin * 10) / 10,
    retention,
    hardest,
    easiest,
    mostPlayed,
    failedWords,
    modes,
    funnel,
  }
}
