// -----------------------------------------------------------------------------
// Word-curation overrides.
//
// Admins mark words as `approved` (force into the answer pool) or `rejected`
// (remove from it). Decisions are stored in Supabase when configured, else in
// localStorage (local-only fallback so /admin is usable without any setup).
//
// Supabase is reached over its plain REST API with `fetch` — no SDK dependency,
// so nothing heavy ships in the player bundle. Reads use the public anon key;
// writes go through a SECURITY DEFINER RPC that checks a server-side secret
// (see supabase/schema.sql), so the admin password never lives in the bundle.
// -----------------------------------------------------------------------------

// approved → forced into answers · rejected → out of answers, still a guess
// blocked  → out of answers AND rejected as a guess (slurs / profanity)
export type Decision = 'approved' | 'rejected' | 'blocked'
export type OverrideMap = Record<string, Decision>

const LS_KEY = 'sozle:overrides:v1'

// Accept either the base project URL or one that already includes /rest/v1 —
// we normalise to the base so `${URL}/rest/v1/...` is always correct.
const URL = (import.meta.env.VITE_SUPABASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/, '')
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export function supabaseConfigured(): boolean {
  return Boolean(URL && KEY)
}

function headers(): Record<string, string> {
  return {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    'Content-Type': 'application/json',
  }
}

export { supabaseConfigured as isSupabaseConfigured }
export const supabaseUrl = URL
export function supabaseHeaders(): Record<string, string> {
  return headers()
}
export async function supabaseRpc<T>(fn: string, body: unknown): Promise<T> {
  return rpc<T>(fn, body)
}

async function rpc<T>(fn: string, body: unknown): Promise<T> {
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error((await res.text()) || `RPC ${fn} failed`)
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

// ---- reads -----------------------------------------------------------------

export async function fetchOverrides(): Promise<OverrideMap> {
  if (!supabaseConfigured()) return readLocal()
  const res = await fetch(`${URL}/rest/v1/word_overrides?select=word,decision`, {
    headers: headers(),
  })
  if (!res.ok) throw new Error('overrides fetch failed')
  const rows = (await res.json()) as { word: string; decision: Decision }[]
  const map: OverrideMap = {}
  for (const r of rows) map[r.word] = r.decision
  return map
}

// ---- writes ----------------------------------------------------------------

/**
 * Verify the admin password. In local mode any value unlocks (local-only).
 * Throws if the RPC itself fails (missing function / unreachable DB) so the
 * caller can show a real "server error" instead of a misleading "wrong password".
 */
export async function verifySecret(secret: string): Promise<boolean> {
  if (!supabaseConfigured()) return true
  return (await rpc<boolean>('verify_admin_secret', { p_secret: secret })) === true
}

/** Set (or 'clear') a word's decision. Requires the correct secret in DB mode. */
export async function setDecision(
  word: string,
  len: number,
  decision: Decision | 'clear',
  secret: string,
): Promise<void> {
  if (!supabaseConfigured()) {
    writeLocal(word, decision)
    return
  }
  await rpc<void>('set_word_decision', {
    p_word: word,
    p_len: len,
    p_decision: decision,
    p_secret: secret,
  })
}

// ---- localStorage fallback -------------------------------------------------

function readLocal(): OverrideMap {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '{}') as OverrideMap
  } catch {
    return {}
  }
}

function writeLocal(word: string, decision: Decision | 'clear'): void {
  const map = readLocal()
  if (decision === 'clear') delete map[word]
  else map[word] = decision
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(map))
  } catch {
    /* ignore quota errors */
  }
}

// -----------------------------------------------------------------------------
// Missing-word requests: track well-formed guesses that aren't in our list, so
// the admin can see which words players actually want (ranked by attempts).
// -----------------------------------------------------------------------------

export interface MissingWord {
  word: string
  len: number
  tries: number
}

const LS_MISSING = 'sozle:missing:v1'

/** Record one attempt at a word we don't accept. Fire-and-forget. */
export async function logMissingWord(word: string, len: number): Promise<void> {
  if (!supabaseConfigured()) {
    bumpLocalMissing(word, len)
    return
  }
  try {
    await rpc<void>('log_missing_word', { p_word: word, p_len: len })
  } catch {
    /* best-effort — never disrupt play */
  }
}

/** All missing words, most-tried first. */
export async function fetchMissingWords(): Promise<MissingWord[]> {
  if (!supabaseConfigured()) return readLocalMissing()
  const res = await fetch(
    `${URL}/rest/v1/missing_words?select=word,len,tries&order=tries.desc&limit=500`,
    { headers: headers() },
  )
  if (!res.ok) throw new Error('missing words fetch failed')
  return (await res.json()) as MissingWord[]
}

/** Admin: remove a request (after approving or dismissing it). */
export async function resolveMissingWord(word: string, secret: string): Promise<void> {
  if (!supabaseConfigured()) {
    removeLocalMissing(word)
    return
  }
  await rpc<void>('resolve_missing_word', { p_word: word, p_secret: secret })
}

// ---- localStorage fallback for missing words -------------------------------

type LocalMissing = Record<string, { len: number; tries: number; ts?: number }>

function readLocalMissingMap(): LocalMissing {
  try {
    return JSON.parse(localStorage.getItem(LS_MISSING) || '{}') as LocalMissing
  } catch {
    return {}
  }
}

function readLocalMissing(): MissingWord[] {
  const map = readLocalMissingMap()
  return Object.entries(map)
    .map(([word, v]) => ({ word, len: v.len, tries: v.tries }))
    .sort((a, b) => b.tries - a.tries)
}

function bumpLocalMissing(word: string, len: number): void {
  const map = readLocalMissingMap()
  const cur = map[word]
  map[word] = { len, tries: (cur?.tries ?? 0) + 1, ts: Date.now() }
  try {
    localStorage.setItem(LS_MISSING, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

function removeLocalMissing(word: string): void {
  const map = readLocalMissingMap()
  delete map[word]
  try {
    localStorage.setItem(LS_MISSING, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

// -----------------------------------------------------------------------------
// Length config: which word lengths the admin has enabled/disabled. Only
// overrides are stored; unset lengths fall back to DEFAULT_ENABLED (lengths.ts).
// -----------------------------------------------------------------------------

export type LengthConfig = Record<number, boolean>

const LS_LENGTHS = 'sozle:lengths:v1'

export async function fetchLengthConfig(): Promise<LengthConfig> {
  if (!supabaseConfigured()) return readLocalLengths()
  const res = await fetch(`${URL}/rest/v1/length_config?select=len,enabled`, {
    headers: headers(),
  })
  if (!res.ok) throw new Error('length config fetch failed')
  const rows = (await res.json()) as { len: number; enabled: boolean }[]
  const cfg: LengthConfig = {}
  for (const r of rows) cfg[r.len] = r.enabled
  return cfg
}

export async function setLengthEnabled(
  len: number,
  enabled: boolean,
  secret: string,
): Promise<void> {
  if (!supabaseConfigured()) {
    writeLocalLength(len, enabled)
    return
  }
  await rpc<void>('set_length_enabled', { p_len: len, p_enabled: enabled, p_secret: secret })
}

function readLocalLengths(): LengthConfig {
  try {
    return JSON.parse(localStorage.getItem(LS_LENGTHS) || '{}') as LengthConfig
  } catch {
    return {}
  }
}

function writeLocalLength(len: number, enabled: boolean): void {
  const cfg = readLocalLengths()
  cfg[len] = enabled
  try {
    localStorage.setItem(LS_LENGTHS, JSON.stringify(cfg))
  } catch {
    /* ignore */
  }
}

// -----------------------------------------------------------------------------
// Missing-word cleanup: auto-remove stale low-try requests + a manual purge.
// -----------------------------------------------------------------------------

const LS_CLEANCFG = 'sozle:cleancfg:v1'

export async function fetchAutoCleanEnabled(): Promise<boolean> {
  if (!supabaseConfigured()) return readLocalCleanCfg()
  const res = await fetch(`${URL}/rest/v1/missing_clean_config?select=auto_enabled&id=eq.1`, {
    headers: headers(),
  })
  if (!res.ok) throw new Error('clean config fetch failed')
  const rows = (await res.json()) as { auto_enabled: boolean }[]
  return rows[0]?.auto_enabled ?? true
}

export async function setAutoCleanEnabled(enabled: boolean, secret: string): Promise<void> {
  if (!supabaseConfigured()) {
    writeLocalCleanCfg(enabled)
    return
  }
  await rpc<void>('set_missing_autoclean', { p_enabled: enabled, p_secret: secret })
}

/** Admin: delete all requests with tries <= maxTries. Returns how many. */
export async function cleanMissingWords(maxTries: number, secret: string): Promise<number> {
  if (!supabaseConfigured()) return cleanLocalMissing(maxTries)
  return (await rpc<number>('clean_missing_words', { p_max_tries: maxTries, p_secret: secret })) ?? 0
}

/** Opportunistic: apply the auto-rule (<=2 tries, >5 days) if enabled. */
export async function autoCleanMissing(): Promise<void> {
  if (!supabaseConfigured()) {
    autoCleanLocal()
    return
  }
  try {
    await rpc<number>('autoclean_missing_words', {})
  } catch {
    /* best-effort */
  }
}

function readLocalCleanCfg(): boolean {
  try {
    const v = localStorage.getItem(LS_CLEANCFG)
    return v == null ? true : JSON.parse(v) === true
  } catch {
    return true
  }
}
function writeLocalCleanCfg(enabled: boolean): void {
  try {
    localStorage.setItem(LS_CLEANCFG, JSON.stringify(enabled))
  } catch {
    /* ignore */
  }
}
function cleanLocalMissing(maxTries: number): number {
  const map = readLocalMissingMap()
  let n = 0
  for (const w of Object.keys(map)) {
    if (map[w].tries <= maxTries) {
      delete map[w]
      n++
    }
  }
  try {
    localStorage.setItem(LS_MISSING, JSON.stringify(map))
  } catch {
    /* ignore */
  }
  return n
}
function autoCleanLocal(): void {
  if (!readLocalCleanCfg()) return
  const map = readLocalMissingMap()
  const cutoff = Date.now() - 5 * 24 * 60 * 60 * 1000
  let changed = false
  for (const w of Object.keys(map)) {
    const e = map[w]
    if (e.tries <= 2 && (e.ts ?? 0) < cutoff) {
      delete map[w]
      changed = true
    }
  }
  if (changed) {
    try {
      localStorage.setItem(LS_MISSING, JSON.stringify(map))
    } catch {
      /* ignore */
    }
  }
}
