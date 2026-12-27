// -----------------------------------------------------------------------------
// Azerbaijani alphabet helpers
//
// The Azerbaijani Latin alphabet has 32 letters and two tricky "dotted / dotless
// i" pairs that JavaScript's default toUpperCase()/toLowerCase() get wrong:
//   • lowercase "i"  -> uppercase "İ"  (dotted)
//   • lowercase "ı"  -> uppercase "I"  (dotless)
// We keep all game state in lowercase and convert to uppercase only for display,
// using explicit maps so the i/İ and ı/I pairs are always correct.
// -----------------------------------------------------------------------------

// Canonical alphabet order (lowercase).
export const AZ_ALPHABET = [
  'a', 'b', 'c', 'ç', 'd', 'e', 'ə', 'f', 'g', 'ğ', 'h', 'x', 'ı', 'i',
  'j', 'k', 'q', 'l', 'm', 'n', 'o', 'ö', 'p', 'r', 's', 'ş', 't', 'u',
  'ü', 'v', 'y', 'z',
] as const

const UPPER_MAP: Record<string, string> = { i: 'İ', ı: 'I' }
const LOWER_MAP: Record<string, string> = { İ: 'i', I: 'ı' }

/** Uppercase a single Azerbaijani letter for display. */
export function azUpperChar(ch: string): string {
  return UPPER_MAP[ch] ?? ch.toUpperCase()
}

/** Uppercase a whole Azerbaijani string for display. */
export function azUpper(s: string): string {
  let out = ''
  for (const ch of s) out += azUpperChar(ch)
  return out
}

/** Lowercase a single Azerbaijani letter to the canonical internal form. */
export function azLowerChar(ch: string): string {
  return LOWER_MAP[ch] ?? ch.toLowerCase()
}

/** Lowercase a whole Azerbaijani string to the canonical internal form. */
export function azLower(s: string): string {
  let out = ''
  for (const ch of s) out += azLowerChar(ch)
  return out
}

const ALPHABET_SET = new Set<string>(AZ_ALPHABET)

/** Is this a valid single Azerbaijani letter (already lowercased)? */
export function isAzLetter(ch: string): boolean {
  return ALPHABET_SET.has(ch)
}

// Split a word into its letters. Every Azerbaijani letter is a single JS code
// unit here (no combining marks in our data set), so [...word] is safe, but we
// keep this helper as the single source of truth in case that ever changes.
export function azLetters(word: string): string[] {
  return [...word]
}

/**
 * Physical-key → Azerbaijani letter map, keyed by `KeyboardEvent.code` (the
 * layout-independent physical position). This mirrors the standard Azerbaijani
 * Latin keyboard, so on a US/English keyboard the special letters land exactly
 * where an Azerbaijani typist expects them — e.g. the `]`/`}` key produces Ğ,
 * `[`/`{` → Ö, `'`/`"` → Ə, `;`/`:` → I (dotless), `,`/`<` → Ç, `.`/`>` → Ş,
 * and the W key (unused in Azerbaijani) → Ü. Using `code` means it works no
 * matter which OS keyboard layout is active.
 */
export const AZ_KEY_CODE_MAP: Record<string, string> = {
  // special-letter positions on the standard Azerbaijani keyboard
  KeyW: 'ü',
  BracketLeft: 'ö',
  BracketRight: 'ğ',
  Semicolon: 'ı',
  Quote: 'ə',
  Comma: 'ç',
  Period: 'ş',
  // every other letter key maps to its own Latin letter
  KeyA: 'a', KeyB: 'b', KeyC: 'c', KeyD: 'd', KeyE: 'e', KeyF: 'f', KeyG: 'g',
  KeyH: 'h', KeyI: 'i', KeyJ: 'j', KeyK: 'k', KeyL: 'l', KeyM: 'm', KeyN: 'n',
  KeyO: 'o', KeyP: 'p', KeyQ: 'q', KeyR: 'r', KeyS: 's', KeyT: 't', KeyU: 'u',
  KeyV: 'v', KeyX: 'x', KeyY: 'y', KeyZ: 'z',
}

/**
 * Cyrillic-key → Azerbaijani Latin transliteration. This is intentionally
 * based on the character produced by the active keyboard (rather than the
 * physical key position), so Russian-keyboard users can type by sound without
 * switching layouts. It also recognises the Azerbaijani Cyrillic characters
 * still found on older keyboards and in legacy text.
 */
export const RU_AZ_KEY_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'ö', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'c', ч: 'ç', ш: 'ş', щ: 'ş',
  ъ: 'ı', ы: 'ı', ь: 'ə', э: 'ə', ю: 'ü', я: 'a',
  ә: 'ə', ғ: 'ğ', ҝ: 'k', ө: 'ö', ү: 'ü', ҹ: 'ç', ј: 'j', һ: 'h',
}

/**
 * Resolve a physical keydown to an Azerbaijani letter (or null if it isn't one).
 *
 * 1. If the produced character is itself an Azerbaijani letter (native AZ
 *    keyboard, or a directly-typed ə/ç/ş…), use it as-is.
 * 2. Otherwise fall back to the physical-position map above, so English-keyboard
 *    users get the letter the Azerbaijani layout would put on that key.
 */
export function azLetterFromKeyboardEvent(key: string, code: string): string | null {
  if (key && key.length === 1) {
    const lower = azLowerChar(key)
    if (isAzLetter(lower)) return lower
    const cyrillic = RU_AZ_KEY_MAP[key.toLocaleLowerCase('ru')]
    if (cyrillic) return cyrillic
  }
  return AZ_KEY_CODE_MAP[code] ?? null
}
