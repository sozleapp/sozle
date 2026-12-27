import { fetchOverrides, fetchLengthConfig, type OverrideMap } from './overrides'
import { ALL_LENGTHS, computeEnabledLengths, DEFAULT_ENABLED } from './lengths'

// -----------------------------------------------------------------------------
// Word-data access layer.
//
// Word data is split into one dynamically imported module per length under
// src/data/dict/. Players download only the length they select; admin can load
// the complete set. This module builds lookup structures and exposes:
//   • getAnswers(len)        — the EFFECTIVE pool of solutions (after admin
//                              curation overrides are applied)
//   • getDefaultAnswers(len) — the built-in answer-eligible words (before
//                              overrides) — what the /admin panel reviews
//   • getAllWords(len)       — every accepted guess word (for admin search)
//   • isValidWord(w, len)    — whether a guess is accepted
// -----------------------------------------------------------------------------

const baseDictByLength = new Map<number, Set<string>>() // pristine accepted guesses
const dictByLength = new Map<number, Set<string>>() // effective (blocked removed)
const defaultAnswersByLength = new Map<number, string[]>()
const defaultAnswerSetByLength = new Map<number, Set<string>>()
const answersByLength = new Map<number, string[]>() // effective (post-overrides)

const collator = new Intl.Collator('az')

type DictionaryModule = { DICT_ENTRY: { w: string; a: number } }
const dictionaryLoaders = import.meta.glob<DictionaryModule>('../data/dict/*.ts')
const loadedLengths = new Set<number>()
const loadPromises = new Map<number, Promise<void>>()
let offlinePrefetchPromise: Promise<void> | null = null

// The effective enabled lengths come from Supabase (admin config) and only
// resolve after a network round-trip. To avoid the picker flashing the default
// 3–12 set and then snapping to the admin's set on every visit, we cache the
// last resolved set in localStorage and hydrate from it synchronously at
// startup — so returning players see the right buttons on the very first frame.
const LS_ENABLED_LENGTHS = 'sozle:enabledLengths:v1'

function readCachedLengths(): number[] | null {
  try {
    const raw = localStorage.getItem(LS_ENABLED_LENGTHS)
    if (!raw) return null
    const arr = JSON.parse(raw)
    if (Array.isArray(arr) && arr.every((n) => typeof n === 'number') && arr.length) {
      return arr
    }
  } catch {
    /* ignore */
  }
  return null
}

function writeCachedLengths(lengths: number[]): void {
  try {
    localStorage.setItem(LS_ENABLED_LENGTHS, JSON.stringify(lengths))
  } catch {
    /* ignore */
  }
}

const cachedLengths = readCachedLengths()
let enabledLengths: number[] = cachedLengths ?? DEFAULT_ENABLED
// Do we KNOW the real enabled set yet (from cache or a finished fetch)? While
// false, the UI shows a loading skeleton instead of guessing (and flashing).
let lengthsKnown = cachedLengths != null

// The generated payload is scrambled with a KEYED POLYALPHABETIC substitution
// (four alphabets cycled by letter position, reset at spaces — see
// tools/generate-dictionary.mjs; the same four permutations are derived here and
// inverted). This keeps it unreadable/unsearchable in page source and resists
// the frequency analysis that trivially cracks a single substitution, while
// still compressing well on the wire. It is obfuscation, not security.
const AL = [...'abcçdeəfgğhxıijkqlmnoöprsştuüvyz']
const KEY_SEEDS = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f]
function mulberry32(a: number): () => number {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function invPerm(seed: number): Map<string, string> {
  const rnd = mulberry32(seed)
  const s = [...AL]
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const map = new Map<string, string>()
  for (let i = 0; i < AL.length; i++) map.set(s[i], AL[i]) // inverse
  return map
}
const DEC = KEY_SEEDS.map(invPerm)
function unpackWords(packed: string): string {
  let out = '',
    k = 0
  for (const c of packed) {
    if (c === ' ') {
      out += ' '
      k = 0
      continue
    }
    out += DEC[k % DEC.length].get(c) ?? c
    k++
  }
  return out
}

// The two tiny Supabase config fetches can start the instant the JS evaluates
// (main.tsx calls warmConfig()) — long before the heavy dictionary chunk is
// requested after first paint — so their network time fully overlaps rendering.
let cfgOverrides: Promise<OverrideMap | null> | null = null
let cfgLengths: Promise<Record<number, boolean> | null> | null = null
export function warmConfig(): void {
  if (cfgOverrides) return
  cfgOverrides = fetchOverrides().catch(() => null)
  cfgLengths = fetchLengthConfig().catch(() => null)
}

async function buildLength(length: number): Promise<void> {
  if (loadedLengths.has(length)) return

  // Only download the selected length. On the default five-letter game this
  // replaces the former ~430 kB gzip all-length payload with a ~17 kB chunk.
  // Supabase configuration still resolves in parallel with that download.
  warmConfig()
  const loader = dictionaryLoaders[`../data/dict/${length}.ts`]
  if (!loader) throw new Error(`No dictionary module for ${length}-letter words`)
  const dataPromise = loader()
  const overridesPromise = cfgOverrides!
  const lengthCfgPromise = cfgLengths!

  const { DICT_ENTRY: entry } = await dataPromise
  const words = entry.w ? unpackWords(entry.w).split(' ') : []
  const answers = words.slice(0, entry.a)
  baseDictByLength.set(length, new Set(words))
  dictByLength.set(length, new Set(words))
  defaultAnswersByLength.set(length, answers)
  defaultAnswerSetByLength.set(length, new Set(answers))
  answersByLength.set(length, answers.slice())
  loadedLengths.add(length)

  // Give remote curation a tiny head start, but never let a slow/missing backend
  // hold the board hostage. Fast responses apply before the first game is
  // created; slower responses update the pools quietly after gameplay is ready.
  const configPromise: Promise<[OverrideMap | null, Record<number, boolean> | null]> =
    Promise.all([overridesPromise, lengthCfgPromise])
  const fastConfig = await Promise.race([
    configPromise,
    new Promise<null>((resolve) => globalThis.setTimeout(() => resolve(null), 220)),
  ])
  if (fastConfig) {
    applyFetchedConfig(...fastConfig)
  } else {
    lengthsKnown = true
    void configPromise.then(([overrides, lengthCfg]) => applyFetchedConfig(overrides, lengthCfg))
  }
}

function applyFetchedConfig(
  overrides: OverrideMap | null,
  lengthCfg: Record<number, boolean> | null,
): void {
  // Apply admin curation + length config best-effort. The game already has its
  // built-in dictionary at this point, so offline and degraded-network startup
  // are never blocked by these optional requests.
  if (overrides) {
    try {
      applyOverrides(overrides)
    } catch {
      /* keep defaults */
    }
  }
  if (lengthCfg) {
    enabledLengths = computeEnabledLengths(lengthCfg)
    writeCachedLengths(enabledLengths) // remember for an instant, flash-free next load
  }
  lengthsKnown = true // resolved (or failed → defaults are our best answer)
}

/** Lengths the admin has made playable (falls back to defaults before load). */
export function getEnabledLengths(): number[] {
  return enabledLengths
}

/** False only on a first-ever visit while the admin config is still loading. */
export function areLengthsKnown(): boolean {
  return lengthsKnown
}

/**
 * Recompute the effective pools from the base data ± admin overrides. Three
 * decisions:
 *   • rejected — drop from answers, still an accepted guess.
 *   • blocked  — drop from answers AND from accepted guesses (slurs/profanity:
 *                players can't even type them in).
 *   • approved — force into answers (and add as a guess if new).
 * Rebuilt from the pristine base every call so toggling a decision fully undoes.
 */
export function applyOverrides(map: OverrideMap): void {
  // Answers: defaults minus rejected/blocked.
  for (const [len, def] of defaultAnswersByLength) {
    answersByLength.set(
      len,
      def.filter((w) => map[w] !== 'rejected' && map[w] !== 'blocked'),
    )
  }
  // Guesses: pristine base minus blocked.
  for (const [len, base] of baseDictByLength) {
    dictByLength.set(len, new Set(base))
  }

  for (const [word, decision] of Object.entries(map)) {
    const len = [...word].length
    if (decision === 'blocked') {
      dictByLength.get(len)?.delete(word)
    } else if (decision === 'approved') {
      if (!defaultAnswerSetByLength.has(len)) continue
      dictByLength.get(len)?.add(word) // ensure it's a valid guess too
      if (!defaultAnswerSetByLength.get(len)!.has(word)) {
        const arr = answersByLength.get(len)!
        if (!arr.includes(word)) arr.push(word)
      }
    }
  }

  // Sort for deterministic daily selection.
  for (const [len, arr] of answersByLength) answersByLength.set(len, arr.sort(collator.compare))
}

export function loadDictionary(length?: number): Promise<void> {
  if (length == null) {
    return Promise.all(ALL_LENGTHS.map((candidate) => loadDictionary(candidate))).then(() => undefined)
  }
  if (loadedLengths.has(length)) return Promise.resolve()
  const pending = loadPromises.get(length)
  if (pending) return pending
  const promise = buildLength(length).catch((error) => {
    loadPromises.delete(length)
    throw error
  })
  loadPromises.set(length, promise)
  return promise
}

export function isDictionaryReady(length?: number): boolean {
  return length == null
    ? ALL_LENGTHS.every((candidate) => loadedLengths.has(candidate))
    : loadedLengths.has(length)
}

/**
 * Download every per-length module after the active game is interactive. The
 * service worker stores these hashed chunks, preserving the former ability to
 * change to any word length while offline without putting the full dictionary
 * on the critical startup path. Modules are not decoded into lookup Sets until
 * the player actually chooses their length.
 */
export function prefetchDictionaryForOffline(): Promise<void> {
  if (!offlinePrefetchPromise) {
    offlinePrefetchPromise = Promise.allSettled(
      Object.values(dictionaryLoaders).map((load) => load()),
    ).then(() => undefined)
  }
  return offlinePrefetchPromise
}

/** Effective answer pool (curation applied) — used to pick daily/random words. */
export function getAnswers(length: number): string[] {
  return answersByLength.get(length) ?? []
}

/** Built-in answer-eligible words (intersection + curated), before overrides. */
export function getDefaultAnswers(length: number): string[] {
  return defaultAnswersByLength.get(length) ?? []
}

/** Every accepted guess for a length (for the admin search box). */
export function getAllWords(length: number): string[] {
  const set = dictByLength.get(length)
  return set ? Array.from(set) : []
}

export function isDefaultAnswer(word: string, length: number): boolean {
  return defaultAnswerSetByLength.get(length)?.has(word) ?? false
}

/** Is the guess an accepted word for this length? */
export function isValidWord(guess: string, length: number): boolean {
  const dict = dictByLength.get(length)
  return dict ? dict.has(guess) : false
}
