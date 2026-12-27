// -----------------------------------------------------------------------------
// Generates one lazy-loadable module per word length in src/data/dict/.
//
//   node tools/generate-dictionary.mjs
//
// Inputs (in tools/sources/):
//   • azerbaijani-dictionary.txt — comma-separated dictionary head-words.
//   • azerbaijani-corpus.txt     — newline-separated corpus (words attested in
//     real text) incl. inflected forms and proper nouns.
//   • azerbaijani-lemmas.txt     — newline-separated "word/POS" lemma list
//     (part-of-speech tag after the slash is dropped).
//   • azerbaijani-wordlist.txt   — newline-separated extra word list. GUESS-ONLY:
//     it widens the accepted-guess pool but does NOT vote on answer eligibility.
//
// Every token is filtered to a clean lowercase word using only the 32-letter
// Azerbaijani alphabet (proper nouns, hyphens, apostrophes, digits and foreign
// letters are dropped), then bucketed by letter count (LMIN..LMAX).
//
// ANSWER-eligible words must appear in ALL THREE of the first sources (a strong
// consensus):
// a word present in the corpus AND both dictionaries is genuinely well-known, so
// solutions stay common and avoid "ragebait" obscure answers. Every other word
// from the UNION is still an accepted guess (comprehensive guessing never causes
// ragebait — only obscure answers do). For each length the emitted list puts
// answer words first (`a` = how many), then the guess-only extras — one list,
// no duplication.
//
// The curated common words in src/data/words.ts are folded in here as
// guaranteed answer-eligible words (that file is a BUILD INPUT — it is no
// longer imported by the app, so it doesn't ship to the browser).
//
// The emitted payload is scrambled with a fixed letter-substitution over the
// Azerbaijani alphabet, so the word list isn't readable or Ctrl+F-searchable in
// the page source / network tab — while (unlike base64) keeping the text's
// statistical shape, so gzip/brotli compress it as well as the plain list.
// (Real secrecy would need a server — this keeps casual snooping out.)
// The exact same permutation is derived in src/lib/dictionary.ts to decode.
// -----------------------------------------------------------------------------

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DICTIONARY = join(__dirname, 'sources/azerbaijani-dictionary.txt')
const CORPUS = join(__dirname, 'sources/azerbaijani-corpus.txt')
const LEMMAS = join(__dirname, 'sources/azerbaijani-lemmas.txt')
const WORDLIST = join(__dirname, 'sources/azerbaijani-wordlist.txt') // guess-only
const OUT_DIR = join(__dirname, '../src/data/dict')

const LMIN = 2
const LMAX = 15

const ALPHABET = new Set('abcçdeəfgğhxıijkqlmnoöprsştuüvyz'.split(''))
const az = new Intl.Collator('az')
const cleanLen = (w) => {
  const c = [...w]
  return c.length && c.every((ch) => ALPHABET.has(ch)) ? c.length : 0
}

// Load each source into a set of clean, in-range words.
function loadSet(text, split, transform = (s) => s) {
  const set = new Set()
  for (const raw of text.split(split)) {
    const t = transform(raw).trim()
    const L = cleanLen(t)
    if (L >= LMIN && L <= LMAX) set.add(t)
  }
  return set
}
const dictSet = loadSet(readFileSync(DICTIONARY, 'utf8'), ',')
const corpusSet = loadSet(readFileSync(CORPUS, 'utf8'), /\r?\n/)
const lemmaSet = loadSet(readFileSync(LEMMAS, 'utf8'), /\r?\n/, (s) => s.split('/')[0])
const wordlistSet = loadSet(readFileSync(WORDLIST, 'utf8'), /\r?\n/) // guess-only

// Curated common words (src/data/words.ts) — every quoted token in that file is
// a word; they're guaranteed answer-eligible regardless of source votes.
const CURATED = join(__dirname, '../src/data/words.ts')
const curatedSet = new Set()
for (const m of readFileSync(CURATED, 'utf8').matchAll(/'([^']+)'/g)) {
  const w = m[1].trim()
  const L = cleanLen(w)
  if (L >= LMIN && L <= LMAX) curatedSet.add(w)
}

// Answer-eligible = present in ALL THREE voting sources (dictionary, corpus,
// lemmas). The extra wordlist only widens the guess pool. Everything else in the
// full union is a guess-only extra.
const answerByLen = new Map()
const extraByLen = new Map()
for (let L = LMIN; L <= LMAX; L++) {
  answerByLen.set(L, new Set())
  extraByLen.set(L, new Set())
}
const union = new Set([...dictSet, ...corpusSet, ...lemmaSet, ...wordlistSet, ...curatedSet])
for (const w of union) {
  const L = [...w].length
  const votes = (dictSet.has(w) ? 1 : 0) + (corpusSet.has(w) ? 1 : 0) + (lemmaSet.has(w) ? 1 : 0)
  if (votes === 3 || curatedSet.has(w)) answerByLen.get(L).add(w)
  else extraByLen.get(L).add(w)
}

// Keyed POLYALPHABETIC substitution: four independently-shuffled alphabets are
// cycled by letter position (reset at each space), so the same plaintext letter
// maps to different ciphertext letters depending on where it sits. This defeats
// the simple frequency analysis that cracks a single substitution in seconds.
// dictionary.ts derives the identical four permutations and inverts them.
// NOTE: this is obfuscation, not security — the algorithm ships in the bundle.
const AL = [...'abcçdeəfgğhxıijkqlmnoöprsştuüvyz']
const KEY_SEEDS = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f]
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function perm(seed) {
  const rnd = mulberry32(seed)
  const s = [...AL]
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  return s
}
const ENC = KEY_SEEDS.map((seed) => new Map(AL.map((c, i) => [c, perm(seed)[i]])))
function scramble2(s) {
  let out = '', k = 0
  for (const c of s) {
    if (c === ' ') { out += ' '; k = 0; continue }
    out += ENC[k % ENC.length].get(c) ?? c
    k++
  }
  return out
}

mkdirSync(OUT_DIR, { recursive: true })
let totalA = 0
let totalG = 0
for (let L = LMIN; L <= LMAX; L++) {
  const answers = [...answerByLen.get(L)].sort(az.compare)
  const extras = [...extraByLen.get(L)].sort(az.compare)
  const all = answers.concat(extras)
  totalA += answers.length
  totalG += all.length
  const module = `// AUTO-GENERATED by tools/generate-dictionary.mjs — do not edit by hand.\n` +
    `// ${L}-letter Azerbaijani words; decoded lazily by lib/dictionary.ts.\n` +
    `export const DICT_ENTRY = { a: ${answers.length}, w: ${JSON.stringify(scramble2(all.join(' ')))} } as const\n`
  writeFileSync(join(OUT_DIR, `${L}.ts`), module)
}
console.log(`wrote ${LMAX - LMIN + 1} length modules to ${OUT_DIR}`)
console.log(`answer-eligible words: ${totalA}, total accepted guesses: ${totalG}`)
