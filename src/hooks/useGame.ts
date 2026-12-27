import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  evaluateGuess,
  mergeKeyStates,
  type EvaluatedLetter,
  type KeyState,
  type LetterState,
} from '../lib/game'
import { isValidWord, isDictionaryReady, loadDictionary } from '../lib/dictionary'
import { logMissingWord } from '../lib/overrides'
import { azLetters } from '../lib/az'
import { getDailyWord, getRandomWord, dayIndex } from '../lib/daily'
import {
  clearGame,
  loadGame,
  saveGame,
  type SavedGame,
} from '../lib/storage'

export const MAX_GUESSES = 6

export type GameStatus = 'playing' | 'won' | 'lost'
export type Mode = 'daily' | 'unlimited' | 'blitz' | 'precision' | 'marathon'

export type CellState = LetterState | 'empty' | 'filled'

export interface Cell {
  letter: string
  state: CellState
}

// Per-tile flip timing (kept in sync with the CSS). The row is considered
// fully revealed after the last tile finishes its flip.
export const REVEAL_STAGGER_MS = 250
export const REVEAL_FLIP_MS = 520

interface UseGameOptions {
  mode: Mode
  length: number
  /** Variant-specific board height (standard 6, Precision 3, Marathon 8). */
  maxGuesses?: number
  hardMode: boolean
  extremeMode?: boolean
  /** Themed pack answer pool (unlimited/blitz only). */
  packWords?: string[]
  showToast: (msg: string) => void
  onGameEnd: (r: {
    won: boolean
    attempts: number
    length: number
    answer: string
    elapsedMs: number
  }) => void
}

interface UseGameReturn {
  ready: boolean
  answer: string
  guesses: string[]
  status: GameStatus
  board: Cell[][]
  keyStates: Record<string, KeyState>
  revealingRow: number | null
  shakeRow: number | null
  jumpRow: number | null
  // Stopwatch: when the player started typing (0 = not yet) and, once finished,
  // the frozen final duration (null while still playing).
  startedAt: number
  finishedElapsedMs: number | null
  handleKey: (letter: string) => void
  handleEnter: () => void
  handleBackspace: () => void
  newGame: () => void
  giveUp: () => void
}

function pickAnswer(mode: Mode, length: number, pack?: string[]): string {
  if (mode !== 'daily' && pack && pack.length > 0) {
    // Only pack words that are real, guessable dictionary words of this length.
    const pool = pack.filter((w) => azLetters(w).length === length && isValidWord(w, length))
    if (pool.length > 0) return pool[Math.floor(Math.random() * pool.length)]
  }
  return mode === 'daily' ? getDailyWord(length) : getRandomWord(length)
}

export function useGame(opts: UseGameOptions): UseGameReturn {
  const { mode, length, maxGuesses = MAX_GUESSES, hardMode, extremeMode, packWords, showToast, onGameEnd } = opts

  const [answer, setAnswer] = useState('')
  const [guesses, setGuesses] = useState<string[]>([])
  const [current, setCurrent] = useState('')
  const [status, setStatus] = useState<GameStatus>('playing')

  const [revealingRow, setRevealingRow] = useState<number | null>(null)
  const [shakeRow, setShakeRow] = useState<number | null>(null)
  const [jumpRow, setJumpRow] = useState<number | null>(null)

  // The word data loads lazily (see lib/dictionary). Until it's ready we can't
  // pick an answer or validate guesses, so the board shows a brief loading state.
  const [ready, setReady] = useState(() => isDictionaryReady(length))

  // Stopwatch: starts on the first keystroke of a game. A resumed in-progress
  // game stays PAUSED (startedAt 0) showing its accumulated time until the next
  // keystroke, at which point the clock continues from `pausedBaseRef`.
  const [startedAt, setStartedAt] = useState(0)
  const startedAtRef = useRef(0)
  const setStarted = useCallback((t: number) => {
    startedAtRef.current = t
    setStartedAt(t)
  }, [])
  const pausedBaseRef = useRef(0)
  const [finishedElapsedMs, setFinishedElapsedMs] = useState<number | null>(null)

  // Latest values for use inside timeouts without re-subscribing.
  const answerRef = useRef(answer)
  answerRef.current = answer
  const guessesRef = useRef(guesses)
  guessesRef.current = guesses
  // Guards against double-recording a finished game (e.g. StrictMode).
  const endedRef = useRef(false)
  // Every round gets a monotonic id. Delayed reveal callbacks from a previous
  // mode/length/round are ignored, and the active timer is always cancelled.
  const roundIdRef = useRef(0)
  const revealTimerRef = useRef<number | null>(null)

  const cancelReveal = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current)
      revealTimerRef.current = null
    }
  }, [])

  // Missing-word logging throttle: an invalid guess stays in the row, so a
  // player hammering Enter would log the same word over and over and flood the
  // requests table. Each distinct word is logged at most once per session, and
  // after 2 consecutive invalid submissions we stop logging entirely until a
  // valid word resets the streak.
  const missLogRef = useRef({ streak: 0, logged: new Set<string>() })

  const persist = useCallback(
    (g: string[], st: GameStatus, ans: string, elapsedMs = 0) => {
      if (mode !== 'daily' && mode !== 'unlimited') return // variants are intentionally fresh sessions
      const daily = mode === 'daily'
      const save: SavedGame = {
        // Daily answer is deterministic and recomputed on load, so we never
        // write it to localStorage (keeps the shared word out of reach).
        answer: daily ? '' : ans,
        guesses: g,
        status: st,
        day: daily ? dayIndex() : -1,
        startedAt: startedAtRef.current,
        elapsedMs,
      }
      saveGame(mode as 'daily' | 'unlimited', length, save)
    },
    [mode, length],
  )

  // Load only the selected length. Switching lengths fetches one small chunk
  // instead of making every player download and decode the entire dictionary.
  useEffect(() => {
    const alreadyReady = isDictionaryReady(length)
    setReady(alreadyReady)
    if (alreadyReady) return
    let alive = true
    loadDictionary(length).then(() => {
      if (alive) setReady(true)
    })
    return () => {
      alive = false
    }
  }, [length])

  // (Re)initialise whenever the mode/length changes (or once data is ready):
  // restore a matching saved game or start a fresh one.
  useEffect(() => {
    if (!ready) return
    roundIdRef.current += 1
    cancelReveal()
    const target = pickAnswer(mode, length, packWords)
    const saved = mode === 'daily' || mode === 'unlimited' ? loadGame(mode, length) : null
    const savedValid =
      saved &&
      (mode === 'unlimited'
        ? saved.answer.length === length
        : // daily: answer isn't stored — a save is valid if it's from today
          saved.day === dayIndex())

    endedRef.current = false
    setCurrent('')
    setRevealingRow(null)
    setShakeRow(null)
    setJumpRow(null)

    if (savedValid && saved) {
      // Daily recomputes the answer; unlimited restores the saved one.
      setAnswer(mode === 'daily' ? target : saved.answer)
      setGuesses(saved.guesses)
      setStatus(saved.status)
      endedRef.current = saved.status !== 'playing'
      if (saved.status === 'playing') {
        // Resume PAUSED: show the accumulated time frozen, and only continue
        // the clock once the player types again (the timer never runs before a
        // guess key). `pausedBaseRef` carries the played time forward.
        const played = saved.startedAt && saved.elapsedMs && saved.elapsedMs > 0 ? saved.elapsedMs : 0
        pausedBaseRef.current = played
        setStarted(0)
        setFinishedElapsedMs(played > 0 ? played : null)
      } else {
        setStarted(saved.startedAt ?? 0)
        setFinishedElapsedMs(saved.elapsedMs ?? 0)
        pausedBaseRef.current = 0
      }
    } else {
      setAnswer(target)
      setGuesses([])
      setStatus('playing')
      setStarted(0)
      setFinishedElapsedMs(null)
      pausedBaseRef.current = 0
      if (mode === 'daily') clearGame('daily', length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, length, ready, packWords, cancelReveal])

  useEffect(() => cancelReveal, [cancelReveal])

  // While a length/mode switch is settling, `answer`/`guesses` (still from the
  // previous config) can briefly disagree with the new `length` prop. Gate all
  // derived rendering on this consistency check so we never index past a row's
  // evaluation (which would throw) or flash stale letters.
  const consistent = azLetters(answer).length === length

  const evaluations: EvaluatedLetter[][] = useMemo(
    () => (consistent ? guesses.map((g) => evaluateGuess(g, answer)) : []),
    [guesses, answer, consistent],
  )

  // Keyboard hint colours reflect only rows that have finished revealing.
  const keyStates = useMemo(() => {
    let ks: Record<string, KeyState> = {}
    evaluations.forEach((ev, i) => {
      if (i === revealingRow) return
      ks = mergeKeyStates(ks, ev)
    })
    return ks
  }, [evaluations, revealingRow])

  // Build the visible board grid.
  const board: Cell[][] = useMemo(() => {
    const rows: Cell[][] = []
    for (let r = 0; r < maxGuesses; r++) {
      const row: Cell[] = []
      if (consistent && r < guesses.length) {
        const ev = evaluations[r]
        for (let c = 0; c < length; c++) {
          const cell = ev?.[c]
          row.push(cell ? { letter: cell.letter, state: cell.state } : { letter: '', state: 'empty' })
        }
      } else if (consistent && r === guesses.length && status === 'playing') {
        const letters = azLetters(current)
        for (let c = 0; c < length; c++) {
          row.push(
            c < letters.length
              ? { letter: letters[c], state: 'filled' }
              : { letter: '', state: 'empty' },
          )
        }
      } else {
        for (let c = 0; c < length; c++) row.push({ letter: '', state: 'empty' })
      }
      rows.push(row)
    }
    return rows
  }, [guesses, evaluations, current, length, status, consistent, maxGuesses])

  const busy = revealingRow !== null

  const handleKey = useCallback(
    (letter: string) => {
      if (status !== 'playing' || busy) return
      // Çətin+ (extreme): eliminated letters are locked out entirely.
      if (extremeMode && keyStates[letter] === 'absent') {
        showToast(`"${letter.toLocaleUpperCase('az')}" artıq istisna olunub`)
        return
      }
      // Start (or resume from paused) the clock on the first guess key.
      if (startedAtRef.current === 0) {
        setStarted(Date.now() - pausedBaseRef.current)
        setFinishedElapsedMs(null)
      }
      setCurrent((prev) => (azLetters(prev).length >= length ? prev : prev + letter))
    },
    [status, busy, length, setStarted, extremeMode, keyStates, showToast],
  )

  const handleBackspace = useCallback(() => {
    if (status !== 'playing' || busy) return
    setCurrent((prev) => {
      const l = azLetters(prev)
      l.pop()
      return l.join('')
    })
  }, [status, busy])

  const triggerShake = useCallback((rowIndex: number, msg: string) => {
    showToast(msg)
    setShakeRow(rowIndex)
    window.setTimeout(() => setShakeRow(null), 600)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast])

  // Hard mode: ALL revealed information remains binding. Track fixed positions,
  // yellow positions that cannot be repeated, and the highest known minimum
  // count for every discovered letter across every previous row.
  const hardModeError = useCallback(
    (guessLetters: string[]): string | null => {
      if (!hardMode || guesses.length === 0) return null
      const ordinals = ['1-ci', '2-ci', '3-cü', '4-cü', '5-ci', '6-cı', '7-ci', '8-ci']
      const fixed = new Map<number, string>()
      const forbidden = new Map<number, Set<string>>()
      const minimums = new Map<string, number>()

      for (const previousGuess of guesses) {
        const evaluation = evaluateGuess(previousGuess, answer)
        const rowCounts = new Map<string, number>()
        for (let i = 0; i < evaluation.length; i++) {
          const clue = evaluation[i]
          if (clue.state === 'correct') fixed.set(i, clue.letter)
          if (clue.state === 'present') {
            const atPosition = forbidden.get(i) ?? new Set<string>()
            atPosition.add(clue.letter)
            forbidden.set(i, atPosition)
          }
          if (clue.state !== 'absent') {
            rowCounts.set(clue.letter, (rowCounts.get(clue.letter) ?? 0) + 1)
          }
        }
        for (const [letter, count] of rowCounts) {
          minimums.set(letter, Math.max(minimums.get(letter) ?? 0, count))
        }
      }

      for (const [position, letter] of fixed) {
        if (guessLetters[position] !== letter) {
          return `${ordinals[position] ?? `${position + 1}-ci`} hərf “${letter.toLocaleUpperCase('az')}” olmalıdır`
        }
      }
      for (const [position, letters] of forbidden) {
        if (letters.has(guessLetters[position])) {
          return `“${guessLetters[position].toLocaleUpperCase('az')}” hərfi ${position + 1}-ci yerdə ola bilməz`
        }
      }
      for (const [letter, minimum] of minimums) {
        const actual = guessLetters.filter((candidate) => candidate === letter).length
        if (actual < minimum) {
          return minimum > 1
            ? `Sözdə ən azı ${minimum} “${letter.toLocaleUpperCase('az')}” hərfi olmalıdır`
            : `Söz “${letter.toLocaleUpperCase('az')}” hərfini ehtiva etməlidir`
        }
      }
      return null
    },
    [hardMode, guesses, answer],
  )

  const finishReveal = useCallback(
    (nextGuesses: string[], rowIndex: number, roundId: number) => {
      if (roundId !== roundIdRef.current) return
      revealTimerRef.current = null
      setRevealingRow(null)
      const guess = nextGuesses[rowIndex]
      const won = guess === answerRef.current
      const lost = !won && nextGuesses.length >= maxGuesses
      const elapsed = startedAtRef.current ? Date.now() - startedAtRef.current : 0

      if (won || lost) {
        const st: GameStatus = won ? 'won' : 'lost'
        setStatus(st)
        if (won) setJumpRow(rowIndex)
        setFinishedElapsedMs(elapsed)
        persist(nextGuesses, st, answerRef.current, elapsed)
        if (!endedRef.current) {
          endedRef.current = true
          onGameEnd({
            won,
            attempts: nextGuesses.length,
            length,
            answer: answerRef.current,
            elapsedMs: elapsed,
          })
        }
      } else {
        // Keep the in-game elapsed time in the save so a resumed game's clock
        // continues from played time, not wall time.
        persist(nextGuesses, 'playing', answerRef.current, elapsed)
      }
    },
    [persist, onGameEnd, length, maxGuesses],
  )

  const handleEnter = useCallback(() => {
    if (status !== 'playing' || busy) return
    const guessLetters = azLetters(current)
    const rowIndex = guessesRef.current.length

    if (guessLetters.length < length) {
      triggerShake(rowIndex, 'Kifayət qədər hərf yoxdur')
      return
    }
    if (!isValidWord(current, length)) {
      triggerShake(
        rowIndex,
        `“${current.toLocaleUpperCase('az')}” lüğətdə yoxdur — sözünüz silinməyib, düzəldə bilərsiniz`,
      )
      // Record the miss so the admin can see which words players want (throttled
      // — see missLogRef). The guess is already full-length and all-Azerbaijani.
      const ml = missLogRef.current
      ml.streak += 1
      if (ml.streak <= 2 && !ml.logged.has(current)) {
        ml.logged.add(current)
        void logMissingWord(current, length)
      }
      return
    }
    missLogRef.current.streak = 0 // a valid word ends the invalid streak
    const hmErr = hardModeError(guessLetters)
    if (hmErr) {
      triggerShake(rowIndex, hmErr)
      return
    }

    const nextGuesses = [...guessesRef.current, current]
    const roundId = roundIdRef.current
    setGuesses(nextGuesses)
    setCurrent('')
    setRevealingRow(rowIndex)

    const revealDuration = (length - 1) * REVEAL_STAGGER_MS + REVEAL_FLIP_MS
    cancelReveal()
    revealTimerRef.current = window.setTimeout(
      () => finishReveal(nextGuesses, rowIndex, roundId),
      revealDuration,
    )
  }, [status, busy, current, length, triggerShake, hardModeError, finishReveal, cancelReveal])

  // Surrender: flag the round as lost, freeze the timer and reveal the answer
  // (via the normal end-of-game path, so stats/leaderboard record it too).
  const giveUp = useCallback(() => {
    if (status !== 'playing' || !ready) return
    cancelReveal()
    roundIdRef.current += 1
    const elapsed = startedAtRef.current ? Date.now() - startedAtRef.current : 0
    setStatus('lost')
    setFinishedElapsedMs(elapsed)
    persist(guessesRef.current, 'lost', answerRef.current, elapsed)
    if (!endedRef.current) {
      endedRef.current = true
      onGameEnd({
        won: false,
        attempts: guessesRef.current.length,
        length,
        answer: answerRef.current,
        elapsedMs: elapsed,
      })
    }
  }, [status, ready, persist, onGameEnd, length, cancelReveal])

  const newGame = useCallback(() => {
    if (mode === 'daily') return
    cancelReveal()
    roundIdRef.current += 1
    if (mode === 'unlimited') clearGame('unlimited', length)
    endedRef.current = false
    missLogRef.current.streak = 0 // fresh round, fresh throttle (dedupe set stays)
    setAnswer(pickAnswer(mode, length, packWords))
    setGuesses([])
    setCurrent('')
    setStatus('playing')
    setRevealingRow(null)
    setShakeRow(null)
    setJumpRow(null)
    setStarted(0)
    pausedBaseRef.current = 0
    setFinishedElapsedMs(null)
  }, [mode, length, setStarted, packWords, cancelReveal])

  return {
    ready,
    answer,
    guesses,
    status,
    board,
    keyStates,
    revealingRow,
    shakeRow,
    jumpRow,
    startedAt,
    finishedElapsedMs,
    handleKey,
    handleEnter,
    handleBackspace,
    newGame,
    giveUp,
  }
}
