// -----------------------------------------------------------------------------
// localStorage persistence: settings, per-mode stats, and in-progress games.
// Everything is namespaced and defensively parsed so a corrupt/old value can
// never crash the app — we just fall back to defaults.
// -----------------------------------------------------------------------------

const NS = 'sozle:v1:'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(NS + key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(NS + key, JSON.stringify(value))
  } catch {
    /* storage full or unavailable — ignore, game still works in-memory */
  }
}

// ---- Settings ---------------------------------------------------------------

export type Theme = 'light' | 'dark'
export type Lang = 'az' | 'en'

export interface Settings {
  defaultsVersion: number
  theme: Theme
  lang: Lang // interface language (az default; en for AdSense-supported content)
  hardMode: boolean
  extremeMode: boolean // Çətin+: eliminated letters can't even be typed
  highContrast: boolean
  autoStats: boolean // auto-open the result/stats sheet when a game ends
}

const DEFAULT_SETTINGS: Settings = {
  defaultsVersion: 3,
  theme: 'light',
  lang: 'az',
  hardMode: false,
  extremeMode: false,
  highContrast: false,
  autoStats: true,
}

export function loadSettings(): Settings {
  const stored = read<Partial<Settings>>('settings', {})
  const s = { ...DEFAULT_SETTINGS, ...stored }
  // v2 makes both rule-enforcement modes explicitly opt-in. Existing development
  // profiles that inherited a checked toggle are reset once; choices made after
  // this migration continue to persist normally.
  const storedVersion = stored.defaultsVersion ?? 0
  let migrated = false
  if (storedVersion < 2) {
    s.hardMode = false
    s.extremeMode = false
    migrated = true
  }
  // v3 establishes the product defaults requested for the main experience:
  // light appearance (App already starts in Unlimited at five letters).
  if (storedVersion < 3) {
    s.theme = 'light'
    s.defaultsVersion = 3
    migrated = true
  }
  // The retired "Kağız/Gecə" paper themes migrate to the nearest classic theme.
  const legacy = s.theme as string
  if (legacy === 'paper') s.theme = 'light'
  else if (legacy === 'paper-dark') s.theme = 'dark'
  if (s.lang !== 'en') s.lang = 'az'
  if (migrated) write('settings', s)
  return s
}

export function saveSettings(s: Settings): void {
  write('settings', s)
}

// ---- Stats ------------------------------------------------------------------

export interface Stats {
  played: number
  wins: number
  currentStreak: number
  maxStreak: number
  // wins[i] = games won in (i+1) guesses; index by attempt count - 1
  distribution: number[]
  totalScore: number
  bestScore: number
  bestTimeMs: number // fastest winning solve; 0 = none yet
  worstTimeMs: number // slowest winning solve; 0 = none yet
  totalSolveMs: number // sum of timed winning solves → average time
  timedWins: number // wins that contributed a real time (drives the average)
}

export type StatsMode = 'daily' | 'unlimited' | 'blitz' | 'precision' | 'marathon'

export function emptyStats(maxGuesses = 6): Stats {
  return {
    played: 0,
    wins: 0,
    currentStreak: 0,
    maxStreak: 0,
    distribution: Array(maxGuesses).fill(0),
    totalScore: 0,
    bestScore: 0,
    bestTimeMs: 0,
    worstTimeMs: 0,
    totalSolveMs: 0,
    timedWins: 0,
  }
}

/**
 * Average winning solve time in ms (0 if no timed wins). Divides by timedWins,
 * not total wins, so it stays accurate for players whose history predates
 * time tracking (those old wins simply don't count toward the average).
 */
export function avgSolveMs(s: Stats): number {
  return s.timedWins ? Math.round(s.totalSolveMs / s.timedWins) : 0
}

/** Average number of guesses per win (0 if no wins), from the distribution. */
export function avgAttempts(s: Stats): number {
  const totalGuesses = s.distribution.reduce((sum, n, i) => sum + n * (i + 1), 0)
  return s.wins ? totalGuesses / s.wins : 0
}

// Stats are tracked per mode and word length. Legacy builds stored every mode
// together under `stats:<length>`; preserve that history as Unlimited data,
// which was the original/default mode, while new mode histories stay clean.
function statsKey(mode: StatsMode, length: number): string {
  return `stats:${mode}:${length}`
}

export function loadStats(mode: StatsMode, length: number, maxGuesses = 6): Stats {
  let s = read<Stats | null>(statsKey(mode, length), null)
  if (!s && mode === 'unlimited') {
    s = read<Stats | null>(`stats:${length}`, null)
    if (s) write(statsKey(mode, length), s)
  }
  if (!s) return emptyStats(maxGuesses)
  // Normalise the distribution length in case maxGuesses changed.
  const distribution = Array(maxGuesses).fill(0)
  s.distribution?.forEach((v, i) => {
    if (i < maxGuesses) distribution[i] = v
  })
  return { ...emptyStats(maxGuesses), ...s, distribution }
}

export function recordResult(
  mode: StatsMode,
  length: number,
  won: boolean,
  attempts: number,
  score: number,
  elapsedMs: number,
  maxGuesses = 6,
): Stats {
  const s = loadStats(mode, length, maxGuesses)
  s.played += 1
  if (won) {
    s.wins += 1
    s.currentStreak += 1
    s.maxStreak = Math.max(s.maxStreak, s.currentStreak)
    if (attempts >= 1 && attempts <= maxGuesses) s.distribution[attempts - 1] += 1
    s.totalScore += score
    s.bestScore = Math.max(s.bestScore, score)
    if (elapsedMs > 0) {
      s.totalSolveMs += elapsedMs
      s.timedWins += 1
      if (s.bestTimeMs === 0 || elapsedMs < s.bestTimeMs) s.bestTimeMs = elapsedMs
      if (elapsedMs > s.worstTimeMs) s.worstTimeMs = elapsedMs
    }
  } else {
    s.currentStreak = 0
  }
  write(statsKey(mode, length), s)
  return s
}

// ---- Saved game (persist an in-progress board) ------------------------------

export interface SavedGame {
  answer: string
  guesses: string[]
  status: 'playing' | 'won' | 'lost'
  // For daily games: the puzzle day this save belongs to. -1 for unlimited.
  day: number
  // Stopwatch: when the player first typed (ms epoch; 0 = not started yet) and,
  // for finished games, the frozen final duration.
  startedAt: number
  elapsedMs: number
}

// Light obfuscation for the stored solution so it isn't readable in plain text
// via DevTools → Local Storage. Not encryption (a client-side game can't truly
// hide its answer) — it just keeps casual snooping from spoiling the word.
const MASK = 0x5a
const MASK_TAG = 'm1.'

function maskWord(w: string): string {
  try {
    const bytes = new TextEncoder().encode(w)
    let bin = ''
    for (const b of bytes) bin += String.fromCharCode(b ^ MASK)
    return MASK_TAG + btoa(bin)
  } catch {
    return w
  }
}

function unmaskWord(s: string): string {
  if (!s.startsWith(MASK_TAG)) return s // legacy plaintext save
  try {
    const bin = atob(s.slice(MASK_TAG.length))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0) ^ MASK)
    return new TextDecoder().decode(bytes)
  } catch {
    return ''
  }
}

// One-time migration, runs at module load: older builds stored the solution in
// plain text, and those saves linger for every mode/length until re-saved — so
// the word stayed readable in DevTools. Re-mask every legacy save right away.
function migrateLegacySaves(): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(NS + 'game:')) keys.push(k)
    }
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key)
        if (!raw) continue
        const g = JSON.parse(raw) as SavedGame
        if (g && typeof g.answer === 'string' && g.answer && !g.answer.startsWith(MASK_TAG)) {
          localStorage.setItem(key, JSON.stringify({ ...g, answer: maskWord(g.answer) }))
        }
      } catch {
        /* skip unreadable entry */
      }
    }
  } catch {
    /* storage unavailable — nothing to migrate */
  }
}
migrateLegacySaves()

function gameKey(mode: 'daily' | 'unlimited', length: number): string {
  return `game:${mode}:${length}`
}

export function loadGame(mode: 'daily' | 'unlimited', length: number): SavedGame | null {
  const g = read<SavedGame | null>(gameKey(mode, length), null)
  if (!g) return null
  // Daily saves intentionally omit the answer (it's recomputed deterministically,
  // so the shared word is never sitting in localStorage). Unlimited keeps it,
  // lightly masked, to resume the round.
  return { ...g, answer: unmaskWord(g.answer ?? '') }
}

export function saveGame(
  mode: 'daily' | 'unlimited',
  length: number,
  game: SavedGame,
): void {
  write(gameKey(mode, length), { ...game, answer: maskWord(game.answer) })
}

export function clearGame(mode: 'daily' | 'unlimited', length: number): void {
  try {
    localStorage.removeItem(NS + gameKey(mode, length))
  } catch {
    /* ignore */
  }
}

// ---- Daily history (for the streak calendar) --------------------------------
// Map of dayIndex → 'won' | 'lost' for finished daily games (any length).

export type DailyHistory = Record<number, 'won' | 'lost'>

export function loadDailyHistory(): DailyHistory {
  return read<DailyHistory>('dailyhist', {})
}

export function recordDailyResult(day: number, won: boolean): DailyHistory {
  const h = loadDailyHistory()
  // A win on any length that day counts as a win; don't downgrade a win to loss.
  if (h[day] !== 'won') h[day] = won ? 'won' : 'lost'
  write('dailyhist', h)
  return h
}
