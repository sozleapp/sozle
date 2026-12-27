import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from './components/Header'
import { Board } from './components/Board'
import { Keyboard } from './components/Keyboard'
import { ToastHost, type ToastItem } from './components/Toast'
import { Stopwatch } from './components/Stopwatch'
import { Modal } from './components/Modal'
import { StatsModal } from './components/StatsModal'
import { submitScore } from './lib/leaderboard'
import { track } from './lib/analytics'
import { PACKS, getPack } from './data/packs'
import { computeScore, formatDuration, type ScoreBreakdown } from './lib/score'
import { useGame, MAX_GUESSES, type Mode } from './hooks/useGame'
import { useTileSize } from './hooks/useTileSize'
import { DEFAULT_LENGTH } from './lib/lengths'
import { getEnabledLengths, areLengthsKnown } from './lib/dictionary'
import { evaluateGuess } from './lib/game'
import { azLetterFromKeyboardEvent } from './lib/az'
import { I18nProvider, tFor, winHeadlines } from './lib/i18n'
import {
  loadSettings,
  saveSettings,
  loadStats,
  recordResult,
  recordDailyResult,
  loadDailyHistory,
  emptyStats,
  type Settings,
  type Stats,
  type DailyHistory,
} from './lib/storage'
import {
  dailyPuzzleNumber,
  msUntilTomorrow,
  dayIndex,
} from './lib/daily'

const Confetti = lazy(() => import('./components/Confetti').then((module) => ({ default: module.Confetti })))
const HelpModal = lazy(() => import('./components/HelpModal').then((module) => ({ default: module.HelpModal })))
const SettingsModal = lazy(() => import('./components/SettingsModal').then((module) => ({ default: module.SettingsModal })))
const LeaderboardModal = lazy(() => import('./components/LeaderboardModal').then((module) => ({ default: module.LeaderboardModal })))
const CalendarModal = lazy(() => import('./components/CalendarModal').then((module) => ({ default: module.CalendarModal })))
const ReplayModal = lazy(() => import('./components/ReplayModal').then((module) => ({ default: module.ReplayModal })))

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

const DEFAULT_BLITZ_SECONDS = 90
const BLITZ_PRESETS = [30, 60, 90, 120, 180]
const MAX_ROUND_MS = 60 * 60 * 1000

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  // App is the i18n provider's parent, so it can't use the useT() hook itself;
  // derive its translator directly from the current language instead.
  const t = useMemo(() => tFor(settings.lang), [settings.lang])
  const [mode, setMode] = useState<Mode>(() => {
    const requested = new URLSearchParams(window.location.search).get('mode')
    return requested === 'daily' || requested === 'blitz' || requested === 'precision' || requested === 'marathon'
      ? requested
      : 'unlimited'
  })
  const guessesAllowed = mode === 'precision' ? 3 : mode === 'marathon' ? 8 : MAX_GUESSES
  const statsMaxGuesses = 8
  const [length, setLength] = useState<number>(DEFAULT_LENGTH)

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [stats, setStats] = useState<Stats>(() => emptyStats(8))
  const [statsMode, setStatsMode] = useState<Mode>(mode)
  const [showConfetti, setShowConfetti] = useState(false)
  const [dailyHistory, setDailyHistory] = useState<DailyHistory>(() => loadDailyHistory())
  const [now, setNow] = useState(Date.now())

  const [helpOpen, setHelpOpen] = useState(false)
  const [statsOpen, setStatsOpen] = useState(false)
  const [leaderboardOpen, setLeaderboardOpen] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [replayOpen, setReplayOpen] = useState(false)
  const [replayBusy, setReplayBusy] = useState(false)

  // ---- Blitz (score-attack countdown) ----
  const [blitzDuration, setBlitzDuration] = useState(DEFAULT_BLITZ_SECONDS)
  const [blitzDurationInput, setBlitzDurationInput] = useState(String(DEFAULT_BLITZ_SECONDS))
  const [blitzLeft, setBlitzLeft] = useState(DEFAULT_BLITZ_SECONDS * 1000) // ms
  const blitzDeadlineRef = useRef(0)
  const [blitzScore, setBlitzScore] = useState(0)
  const [blitzSolved, setBlitzSolved] = useState(0)
  const [blitzRunning, setBlitzRunning] = useState(false)
  const [blitzStarted, setBlitzStarted] = useState(false)
  const [blitzOver, setBlitzOver] = useState(false)
  const [blitzResultOpen, setBlitzResultOpen] = useState(false)
  const [blitzLastWord, setBlitzLastWord] = useState('')
  const blitzScoreRef = useRef(0)
  const blitzSolvedRef = useRef(0)

  // ---- Themed pack (Mövzu) for unlimited/blitz ----
  const [packId, setPackId] = useState<string>('')
  // Topic packs are Blitz-only; daily/unlimited always draw from the full pool.
  const packWords = useMemo(
    () => (mode === 'blitz' ? getPack(packId || null)?.words : undefined),
    [packId, mode],
  )
  const [shareLabel, setShareLabel] = useState(() => tFor(loadSettings().lang)('share.button'))

  const toastId = useRef(0)
  const autoStatsTimer = useRef<number | undefined>(undefined)

  // ---- toast queue ----------------------------------------------------------
  const showToast = useCallback((message: string) => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, message }])
    window.setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id))
    }, 2600)
  }, [])

  // ---- game end -------------------------------------------------------------
  const onGameEnd = useCallback(
    (r: { won: boolean; attempts: number; length: number; answer: string; elapsedMs: number }) => {
      const score = r.won
        ? computeScore(r.attempts, r.elapsedMs, r.length).total
        : 0
      // Blitz: record each completed word in its own mode history, then roll
      // straight into the next word without interrupting the session.
      if (mode === 'blitz') {
        const next = recordResult(mode, r.length, r.won, r.attempts, score, r.elapsedMs, statsMaxGuesses)
        setStats(next)
        if (r.won) {
          blitzScoreRef.current += score
          blitzSolvedRef.current += 1
          setBlitzScore(blitzScoreRef.current)
          setBlitzSolved(blitzSolvedRef.current)
          showToast(t('toast.points', { n: score }))
        } else {
          showToast(t('toast.word', { w: r.answer.toLocaleUpperCase('az') }))
        }
        track('game_end', {
          mode,
          len: r.length,
          won: r.won,
          attempts: r.attempts,
          ms: r.elapsedMs,
          word: r.answer,
        })
        return
      }
      const next = recordResult(mode, r.length, r.won, r.attempts, score, r.elapsedMs, statsMaxGuesses)
      setStats(next)
      // Post the anonymous result to the leaderboard (wins only, with a real time).
      if (r.won && r.elapsedMs > 0) {
        void submitScore({
          length: r.length,
          mode,
          attempts: r.attempts,
          // The server drops >1h results as junk; clamp so a long-running
          // (but finished) game still counts on the board.
          elapsedMs: Math.min(r.elapsedMs, 3_599_000),
          score,
        })
      }
      // Record the daily result for the streak calendar.
      if (mode === 'daily') setDailyHistory(recordDailyResult(dayIndex(), r.won))
      // Anonymous analytics (a loss with unused rows means the player gave up).
      track('game_end', {
        mode,
        len: r.length,
        won: r.won,
        attempts: r.attempts,
        ms: r.elapsedMs,
        word: r.answer,
        gaveup: !r.won && r.attempts < guessesAllowed,
      })
      if (r.won) {
        setShowConfetti(true)
        const headlines = winHeadlines(settings.lang)
        showToast(headlines[Math.min(r.attempts - 1, headlines.length - 1)])
      } else {
        showToast(t('toast.word', { w: r.answer.toLocaleUpperCase('az') }))
      }
      // Subtle haptic tap on phones (no-op where unsupported).
      try {
        navigator.vibrate?.(r.won ? [18, 70, 36] : 70)
      } catch {
        /* ignore */
      }
      // Auto-open the result sheet only if the player hasn't turned it off (so
      // they can chain games without the popup, and still check stats manually).
      window.clearTimeout(autoStatsTimer.current)
      if (settings.autoStats) {
        autoStatsTimer.current = window.setTimeout(
          () => {
            setStatsMode(mode)
            setStatsOpen(true)
          },
          r.won ? 2200 : 1700,
        )
      }
    },
    [showToast, settings.autoStats, settings.lang, mode, t, guessesAllowed],
  )

  const game = useGame({
    mode,
    length,
    maxGuesses: guessesAllowed,
    hardMode: settings.hardMode,
    extremeMode: settings.extremeMode,
    packWords,
    showToast,
    onGameEnd,
  })
  const { ref: boardAreaRef, size: tileSize } = useTileSize(length, guessesAllowed)

  // Which lengths the length picker shows (admin-controlled; defaults until the
  // dictionary/config finish loading).
  // Hydrate from the dictionary module, which itself reads a localStorage cache
  // of the admin's last-resolved set — so returning players get the right length
  // buttons on the first frame. On a first-ever visit (no cache yet) the picker
  // shows a loading skeleton instead of guessing-then-flashing the default set.
  const [enabledLengths, setEnabledLengths] = useState<number[]>(() => getEnabledLengths())
  const [lengthsReady, setLengthsReady] = useState<boolean>(() => areLengthsKnown())
  useEffect(() => {
    if (game.ready) {
      setEnabledLengths(getEnabledLengths())
      setLengthsReady(true)
    }
  }, [game.ready])
  useEffect(() => {
    if (enabledLengths.length && !enabledLengths.includes(length)) {
      setLength(enabledLengths.includes(DEFAULT_LENGTH) ? DEFAULT_LENGTH : enabledLengths[0])
    }
  }, [enabledLengths, length])

  // ---- settings & theme -----------------------------------------------------
  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    root.dataset.contrast = settings.highContrast ? 'high' : 'normal'
    root.style.colorScheme = settings.theme === 'dark' ? 'dark' : 'light'
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute(
      'content',
      settings.theme === 'dark' ? '#0f172a' : '#eef8f6',
    )
  }, [settings.theme, settings.highContrast])

  // Reflect the interface language on <html lang> for a11y + SEO/AdSense.
  useEffect(() => {
    document.documentElement.lang = settings.lang
  }, [settings.lang])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      saveSettings(next)
      return next
    })
  }, [])

  // ---- stats reload on mode / length change --------------------------------
  useEffect(() => {
    setStats(loadStats(mode, length, statsMaxGuesses))
  }, [mode, length])

  const modalStats = useMemo(
    () => loadStats(statsMode, length, statsMaxGuesses),
    [statsMode, length, stats],
  )

  // ---- Blitz lifecycle ------------------------------------------------------
  // Entering blitz (or re-entering) resets the session.
  useEffect(() => {
    if (mode !== 'blitz') return
    blitzScoreRef.current = 0
    blitzSolvedRef.current = 0
    setBlitzScore(0)
    setBlitzSolved(0)
    setBlitzLeft(blitzDuration * 1000)
    setBlitzRunning(false)
    setBlitzStarted(false)
    setBlitzOver(false)
    setBlitzResultOpen(false)
    setBlitzLastWord('')
  }, [mode, blitzDuration])

  const setBlitzSeconds = useCallback((seconds: number) => {
    const next = Math.max(10, Math.min(900, Math.round(seconds) || DEFAULT_BLITZ_SECONDS))
    setBlitzDuration(next)
    setBlitzDurationInput(String(next))
    setBlitzLeft(next * 1000)
  }, [])

  const startBlitz = useCallback(() => {
    if (mode !== 'blitz' || !game.ready || blitzOver) return
    setBlitzLeft(blitzDuration * 1000)
    setBlitzStarted(true)
    setBlitzRunning(false)
  }, [mode, game.ready, blitzOver, blitzDuration])

  // The setup button only arms the session. The countdown begins on the first
  // actual letter, so reading the board or moving a thumb never wastes time.
  const beginBlitz = useCallback(() => {
    if (mode !== 'blitz' || !blitzStarted || blitzRunning || blitzOver) return
    blitzDeadlineRef.current = Date.now() + blitzDuration * 1000
    setBlitzRunning(true)
    track('game_start', { mode: 'blitz', len: length, seconds: blitzDuration, pack: packId || 'all' })
  }, [mode, blitzStarted, blitzRunning, blitzOver, blitzDuration, length, packId])

  const handleGameLetter = useCallback((letter: string) => {
    if (mode === 'blitz') beginBlitz()
    game.handleKey(letter)
  }, [mode, beginBlitz, game])

  // Tick against the deadline (drift-free) + time-up: submit the session total.
  // The state value is quantised (1s steps, 100ms in the last 10s) so renders
  // only happen when the displayed time actually changes.
  useEffect(() => {
    if (mode !== 'blitz' || !blitzRunning || blitzOver) return
    const id = window.setInterval(() => {
      const left = Math.max(0, blitzDeadlineRef.current - Date.now())
      if (left <= 0) {
        window.clearInterval(id)
        setBlitzLeft(0)
        setBlitzRunning(false)
        setBlitzOver(true)
        setBlitzLastWord(game.answer)
        setBlitzResultOpen(true)
        game.giveUp()
        if (blitzSolvedRef.current > 0 || blitzScoreRef.current > 0) {
          void submitScore({
            length,
            mode: 'blitz',
            attempts: blitzSolvedRef.current,
            elapsedMs: blitzDuration * 1000,
            score: blitzScoreRef.current,
          })
        }
        try {
          navigator.vibrate?.([40, 60, 40])
        } catch {
          /* ignore */
        }
        return
      }
      const q = left > 10_000 ? Math.ceil(left / 1000) * 1000 : Math.ceil(left / 100) * 100
      setBlitzLeft((p) => (p === q ? p : q))
    }, 100)
    return () => window.clearInterval(id)
  }, [mode, blitzRunning, blitzOver, length, blitzDuration, game.answer, game.giveUp])

  // After each solved/failed blitz word, roll into the next while time remains.
  useEffect(() => {
    if (mode !== 'blitz' || blitzOver) return
    if (game.status === 'playing') return
    const id = window.setTimeout(() => game.newGame(), 900)
    return () => window.clearTimeout(id)
  }, [mode, blitzOver, game.status, game.newGame])

  // "Yenidən oyna" after time is up returns to the setup screen with a fresh word.
  const restartBlitz = useCallback(() => {
    blitzScoreRef.current = 0
    blitzSolvedRef.current = 0
    setBlitzScore(0)
    setBlitzSolved(0)
    setBlitzLeft(blitzDuration * 1000)
    setBlitzRunning(false)
    setBlitzStarted(false)
    setBlitzOver(false)
    setBlitzResultOpen(false)
    setBlitzLastWord('')
    game.newGame()
  }, [game, blitzDuration])

  // ---- first visit: open help ----------------------------------------------
  useEffect(() => {
    try {
      if (!localStorage.getItem('sozle:v1:seen')) {
        setHelpOpen(true)
        localStorage.setItem('sozle:v1:seen', '1')
      }
    } catch {
      /* ignore */
    }
  }, [])

  // ---- anonymous analytics: one open event per visit ------------------------
  useEffect(() => {
    track('app_open', { theme: loadSettings().theme })
  }, [])

  const trackedRoundRef = useRef('')
  useEffect(() => {
    if (!game.startedAt || game.status !== 'playing' || mode === 'blitz') return
    const key = `${mode}:${length}:${game.answer}:${game.startedAt}`
    if (trackedRoundRef.current === key) return
    trackedRoundRef.current = key
    track('game_start', { mode, len: length })
  }, [game.startedAt, game.status, game.answer, mode, length])

  // Normal rounds expire after one hour. The deadline is derived from the
  // original epoch timestamp, so background-tab throttling never pauses it.
  useEffect(() => {
    if (mode === 'blitz' || game.status !== 'playing' || game.startedAt <= 0) return
    const expiresAt = game.startedAt + MAX_ROUND_MS
    let expired = false
    const expireIfNeeded = () => {
      if (expired || Date.now() < expiresAt || game.status !== 'playing') return
      expired = true
      showToast(t('toast.timeLimit'))
      game.giveUp()
    }
    const timeout = window.setTimeout(expireIfNeeded, Math.max(0, expiresAt - Date.now()))
    const onVisibility = () => {
      if (document.visibilityState === 'visible') expireIfNeeded()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', expireIfNeeded)
    expireIfNeeded()
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', expireIfNeeded)
    }
  }, [mode, game.status, game.startedAt, game.giveUp, showToast, t])

  // ---- analytics: load lazily on idle so it never competes with the game ----
  useEffect(() => {
    if (!import.meta.env.PROD) return
    const load = () => {
      import('@vercel/analytics')
        .then((m) => m.inject())
        .catch(() => {})
      import('@vercel/speed-insights')
        .then((m) => m.injectSpeedInsights())
        .catch(() => {})
    }
    const ric = (
      window as Window & { requestIdleCallback?: (cb: () => void) => number }
    ).requestIdleCallback
    if (ric) ric(load)
    else window.setTimeout(load, 2500)
  }, [])

  // ---- countdown ticker (only needs to run while stats modal is open) ------
  useEffect(() => {
    if (!statsOpen || statsMode !== 'daily') return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [statsOpen, statsMode])

  // ---- physical keyboard ----------------------------------------------------
  const anyModalOpen =
    helpOpen || statsOpen || settingsOpen || leaderboardOpen || calendarOpen || blitzResultOpen || replayOpen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // R = start a new round once the game is over. Unlimited: a fresh word.
      // Blitz: a fresh session (only after time is up). Only fires when the game
      // is finished, so it never clashes with typing the letter R. Works with
      // the stats sheet open, but not while reading help/settings.
      if ((e.key === 'r' || e.key === 'R') && !helpOpen && !settingsOpen) {
        if (mode !== 'daily' && mode !== 'blitz' && game.status !== 'playing') {
          e.preventDefault()
          setStatsOpen(false)
          game.newGame()
          return
        }
        if (mode === 'blitz' && blitzOver) {
          e.preventDefault()
          restartBlitz()
          return
        }
      }
      if (
        anyModalOpen ||
        !game.ready ||
        game.status !== 'playing' ||
        blitzOver ||
        (mode === 'blitz' && !blitzStarted)
      ) return
      const target = e.target as HTMLElement | null
      const interactive = target?.closest('button, input, select, textarea, a')
      const focusedGameKey = target?.closest('.keyboard .key')
      // A clicked on-screen key keeps keyboard focus for accessibility. Enter
      // must still submit the row from there instead of re-clicking the focused
      // letter button. Other controls keep their normal Enter/Space behaviour.
      if (interactive && !focusedGameKey && (e.key === 'Enter' || e.key === ' ')) return
      if (e.key === 'Enter') {
        e.preventDefault()
        game.handleEnter()
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        game.handleBackspace()
      } else {
        const letter = azLetterFromKeyboardEvent(e.key, e.code)
        if (letter) {
          // Stop keys like ' / [ ] from triggering browser quick-find etc.
          e.preventDefault()
          if (mode === 'blitz') beginBlitz()
          game.handleKey(letter)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [anyModalOpen, game, mode, helpOpen, settingsOpen, blitzOver, blitzStarted, restartBlitz, beginBlitz])

  // ---- mode / length switching ---------------------------------------------
  const onModeChange = useCallback((m: Mode) => {
    window.clearTimeout(autoStatsTimer.current)
    setStatsOpen(false)
    setMode(m)
  }, [])

  const onLengthChange = useCallback((n: number) => {
    window.clearTimeout(autoStatsTimer.current)
    setStatsOpen(false)
    setLength(n)
  }, [])

  const onGiveUp = useCallback(() => {
    game.giveUp()
  }, [game])

  // Score breakdown for the just-finished (won) game.
  const result: { score: ScoreBreakdown; elapsedMs: number } | null = useMemo(() => {
    if (game.status !== 'won' || game.finishedElapsedMs == null) return null
    return {
      elapsedMs: game.finishedElapsedMs,
      score: computeScore(game.guesses.length, game.finishedElapsedMs, length),
    }
  }, [game.status, game.finishedElapsedMs, game.guesses.length, length])

  // ---- share ----------------------------------------------------------------
  const buildShareText = useCallback((): string => {
    const rows = game.guesses
      .map((g) =>
        evaluateGuess(g, game.answer)
          .map((c) =>
            c.state === 'correct' ? '🟩' : c.state === 'present' ? '🟨' : '⬛',
          )
          .join(''),
      )
      .join('\n')
    const scoreN = game.status === 'won' ? game.guesses.length : 'X'
    const title = `🟩 Sözlə${mode === 'daily' ? ` · #${dailyPuzzleNumber()}` : ''}`
    const line = result
      ? `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed} · ⏱ ${formatDuration(result.elapsedMs)} · ⭐ ${result.score.total}`
      : `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed}`
    const url = window.location.origin.replace(/^https?:\/\//, '')
    const invite = settings.lang === 'en' ? 'Play too 👉' : 'Sən də oyna 👉'
    return `${title}\n${line}\n\n${rows}\n\n${invite} ${url}`
  }, [game.guesses, game.answer, game.status, mode, length, result, settings.lang, t, guessesAllowed])

  const onShare = useCallback(async () => {
    const text = buildShareText()
    try {
      if (navigator.share) {
        try {
          await navigator.share({ text })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
          // Native share can exist but reject a payload on some webviews. The
          // clipboard fallback keeps the button useful there too.
        }
      }
      await navigator.clipboard.writeText(text)
      setShareLabel(t('share.copiedShort'))
      showToast(t('share.copied'))
      window.setTimeout(() => setShareLabel(t('share.button')), 2000)
    } catch {
      showToast(t('share.failed'))
    }
  }, [buildShareText, showToast, t])

  const onShareBlitz = useCallback(async () => {
    const invite = settings.lang === 'en' ? 'Can you beat my score?' : 'Mənim xalımı keçə bilərsən?'
    const text = `⚡ Sözlə · Blitz\n${blitzDuration}s · ${blitzSolved} ${t('blitz.words')} · ${blitzScore} ${t('blitz.points')}\n\n${invite} ${window.location.origin}/?mode=blitz`
    try {
      if (navigator.share) {
        try {
          await navigator.share({ text })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      await navigator.clipboard.writeText(text)
      showToast(t('share.copied'))
    } catch {
      showToast(t('share.failed'))
    }
  }, [settings.lang, blitzDuration, blitzSolved, blitzScore, t, showToast])

  // Share the result as a rendered PNG (Web Share with a file, else download).
  const onShareImage = useCallback(async () => {
    const scoreN = game.status === 'won' ? game.guesses.length : 'X'
    const subtitle = result
      ? `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed} · ⏱ ${formatDuration(result.elapsedMs)} · ⭐ ${result.score.total}`
      : `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed}`
    try {
      const { renderShareImage } = await import('./lib/shareImage')
      const blob = await renderShareImage({
        guesses: game.guesses,
        answer: game.answer,
        title: `Sözlə${mode === 'daily' ? ` · #${dailyPuzzleNumber()}` : ''}`,
        subtitle,
        theme: settings.theme === 'dark' ? 'dark' : 'light',
      })
      if (!blob) throw new Error('no blob')
      const file = new File([blob], 'sozle.png', { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: buildShareText() })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
          // Fall through to a safe local download when a browser advertises
          // file sharing but rejects it at runtime.
        }
      }
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'sozle.png'
      a.click()
      window.URL.revokeObjectURL(url)
      showToast(t('share.imgSaved'))
    } catch {
      showToast(t('share.imgFailed'))
    }
  }, [game.guesses, game.answer, game.status, mode, length, result, settings.theme, showToast, t, buildShareText, guessesAllowed])

  const onShareReplay = useCallback(async () => {
    if (!game.guesses.length || replayBusy) return
    setReplayBusy(true)
    const scoreN = game.status === 'won' ? game.guesses.length : 'X'
    const subtitle = result
      ? `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed} · ${formatDuration(result.elapsedMs)} · ${result.score.total} ${t('blitz.points')}`
      : `${length} ${t('length.suffix')} · ${scoreN}/${guessesAllowed}`
    try {
      const { renderReplayVideo } = await import('./lib/shareImage')
      const blob = await renderReplayVideo({
        guesses: game.guesses,
        answer: game.answer,
        title: 'Sözlə',
        subtitle,
        theme: settings.theme,
      })
      if (!blob) throw new Error('unsupported')
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      const file = new File([blob], `sozle-replay.${ext}`, { type: blob.type })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: buildShareText() })
          return
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return
        }
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.click()
      URL.revokeObjectURL(url)
      showToast(t('replay.saved'))
    } catch {
      showToast(t('replay.fallbackImage'))
      await onShareImage()
    } finally {
      setReplayBusy(false)
    }
  }, [game.guesses, game.answer, game.status, replayBusy, result, length, settings.theme, buildShareText, showToast, t, onShareImage, guessesAllowed])

  const lastAttempt = game.status === 'won' ? game.guesses.length : 0
  const countdown = useMemo(() => formatCountdown(msUntilTomorrow(new Date(now))), [now])
  const gameInProgress = game.guesses.length > 0 && game.status === 'playing'
  const stopwatchRunning = game.ready && game.status === 'playing' && game.startedAt > 0

  return (
    <I18nProvider lang={settings.lang}>
    <div className={`app app--${mode}`}>
      <Header
        mode={mode}
        onModeChange={onModeChange}
        length={length}
        lengths={enabledLengths}
        lengthsLoading={!lengthsReady}
        streak={stats.currentStreak}
        onLengthChange={onLengthChange}
        onOpenKofeal={() => window.open('https://kofe.al/@sozle', '_blank', 'noopener,noreferrer')}
        onOpenStats={() => {
          setStatsMode(mode)
          setStatsOpen(true)
        }}
        onOpenLeaderboard={() => setLeaderboardOpen(true)}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <main className="play">
        {mode === 'blitz' ? (
          <div className={`blitz-hud${blitzLeft <= 10_000 && !blitzOver && blitzRunning ? ' blitz-hud--low' : ''}`}>
            <span className="blitz-hud__time">
              ⚡{' '}
              {blitzLeft > 9_900
                ? `${Math.floor(Math.ceil(blitzLeft / 1000) / 60)}:${String(Math.ceil(blitzLeft / 1000) % 60).padStart(2, '0')}`
                : (blitzLeft / 1000).toFixed(1)}
            </span>
            <span className="blitz-hud__sep" />
            <span className="blitz-hud__score">{blitzScore} {t('blitz.points')}</span>
            <span className="blitz-hud__sep" />
            <span className="blitz-hud__solved">{blitzSolved} {t('blitz.words')}</span>
          </div>
        ) : (
          <Stopwatch
            startedAt={game.startedAt}
            running={stopwatchRunning}
            frozenMs={game.finishedElapsedMs}
          />
        )}
        <div className="board-area" ref={boardAreaRef}>
          <Board
            board={game.board}
            tileSize={tileSize}
            revealingRow={game.revealingRow}
            shakeRow={game.shakeRow}
            jumpRow={game.jumpRow}
            guessesCount={game.guesses.length}
          />
          {mode === 'blitz' && !blitzStarted && !blitzOver && (
            <div className="blitz-start">
              <div className="blitz-start__card">
                <div className="blitz-start__badge" aria-hidden="true">⚡</div>
                <h2 className="blitz-start__title">
                  {t('blitz.startTitle', { n: blitzDuration })}
                </h2>
                <p className="blitz-start__hint">
                  {t('blitz.startHint', { n: blitzDuration })}
                </p>
                <div className="blitz-duration" role="group" aria-label={t('blitz.duration')}>
                  {BLITZ_PRESETS.map((seconds) => (
                    <button
                      type="button"
                      key={seconds}
                      className={`blitz-duration__preset${blitzDuration === seconds ? ' is-active' : ''}`}
                      aria-pressed={blitzDuration === seconds}
                      onClick={() => setBlitzSeconds(seconds)}
                    >
                      {seconds}s
                    </button>
                  ))}
                </div>
                <label className="blitz-custom">
                  <span>{t('blitz.custom')}</span>
                  <span className="blitz-custom__field">
                    <input
                      type="number"
                      min={10}
                      max={900}
                      step={1}
                      inputMode="numeric"
                      value={blitzDurationInput}
                      onChange={(e) => {
                        const value = e.target.value
                        setBlitzDurationInput(value)
                        const seconds = Number(value)
                        if (Number.isFinite(seconds) && seconds >= 10 && seconds <= 900) {
                          const next = Math.round(seconds)
                          setBlitzDuration(next)
                          setBlitzLeft(next * 1000)
                        }
                      }}
                      onBlur={() => setBlitzSeconds(Number(blitzDurationInput))}
                    />
                    <span>{t('blitz.seconds')}</span>
                  </span>
                </label>
                <label className="blitz-pack">
                  <span>{t('footer.pack')}</span>
                  <select
                    value={packId}
                    onChange={(e) => setPackId(e.target.value)}
                    aria-label={t('footer.pack')}
                  >
                    <option value="">{t('footer.packAll')}</option>
                    {PACKS.map((pk) => (
                      <option key={pk.id} value={pk.id}>{pk.emoji} {pk.name}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn btn--primary blitz-start__go"
                  onClick={startBlitz}
                  disabled={!game.ready}
                  data-autofocus
                >
                  <span aria-hidden="true">⚡</span> {t('blitz.start')}
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="play__footer">
          {!game.ready ? (
            <div className="play__caption">{t('footer.loading')}</div>
          ) : mode !== 'daily' && mode !== 'blitz' && game.status !== 'playing' ? (
            <button className="btn btn--primary play__newgame" onClick={game.newGame}>
              {t('footer.newGame')} <kbd className="kbd-hint">R</kbd>
            </button>
          ) : mode === 'blitz' && blitzOver ? (
            // Inline (non-blocking) blitz result — replay with the button or R.
            <div className="blitz-result">
              <div className="blitz-result__stat">
                <b>{blitzScore}</b> {t('blitz.points')} · <b>{blitzSolved}</b> {t('blitz.words')}
              </div>
              <button className="btn btn--primary blitz-result__go" onClick={restartBlitz}>
                {t('blitz.playAgain')} <kbd className="kbd-hint">R</kbd>
              </button>
              <button className="btn btn--icon" onClick={() => setLeaderboardOpen(true)} aria-label={t('lb.title')} title={t('lb.title')}>
                🏆
              </button>
            </div>
          ) : (
            <div className="play__footer-row">
              {mode === 'daily' && (
                <div className="play__caption">{t('footer.dailyPuzzle', { n: dailyPuzzleNumber() })}</div>
              )}
              {mode === 'unlimited' && <div className="play__caption">{t('footer.unlimited')}</div>}
              {mode === 'precision' && <div className="play__caption">🎯 {t('mode.precisionDesc')}</div>}
              {mode === 'marathon' && <div className="play__caption">♾ {t('mode.marathonDesc')}</div>}
              {mode === 'blitz' && blitzStarted && (
                <div className="play__caption">
                  {!blitzRunning ? `${t('blitz.firstLetterStarts')} · ` : ''}{blitzDuration}s · {getPack(packId || null)?.emoji ?? '∞'} {getPack(packId || null)?.name ?? t('footer.packAll')}
                </div>
              )}
              {game.status === 'playing' && (mode !== 'blitz' || blitzStarted) && (
                <button className="give-up" onClick={onGiveUp} title={t('footer.giveUpTitle')}>
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                    <path d="M5 21V4m0 0h11l-2 4 2 4H5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {t('footer.giveUp')}
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {!(mode === 'blitz' && !blitzStarted) && (
        <Keyboard
          keyStates={game.keyStates}
          onKey={handleGameLetter}
          onEnter={game.handleEnter}
          onBackspace={game.handleBackspace}
          disabled={
            !game.ready ||
            game.status !== 'playing' ||
            game.revealingRow !== null ||
            blitzOver ||
            anyModalOpen
          }
        />
      )}

      <ToastHost toasts={toasts} />
      <Suspense fallback={null}>
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      {leaderboardOpen && <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        length={length}
        mode={mode}
        lengths={enabledLengths}
      />}
      {helpOpen && <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />}
      {settingsOpen && <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={updateSettings}
        gameInProgress={gameInProgress}
      />}
      {statsOpen && <StatsModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        stats={modalStats}
        status={statsMode === mode ? game.status : 'playing'}
        mode={statsMode}
        modes={['daily', 'unlimited', 'blitz', 'precision', 'marathon']}
        onModeChange={setStatsMode}
        answer={statsMode === mode ? game.answer : ''}
        lastAttempt={statsMode === mode ? lastAttempt : 0}
        result={statsMode === mode ? result : null}
        countdown={countdown}
        onShare={onShare}
        onShareImage={onShareImage}
        onReplay={() => {
          setStatsOpen(false)
          setReplayOpen(true)
        }}
        onNewGame={() => {
          setStatsOpen(false)
          game.newGame()
        }}
        shareLabel={shareLabel}
        length={length}
        lengths={enabledLengths}
        onLengthChange={setLength}
      />}
      {replayOpen && <ReplayModal
        open={replayOpen}
        onClose={() => setReplayOpen(false)}
        guesses={game.guesses}
        answer={game.answer}
        onShareVideo={onShareReplay}
        sharing={replayBusy}
      />}
      {calendarOpen && <CalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        history={dailyHistory}
        currentDay={dayIndex()}
      />}
      </Suspense>
      <Modal
        open={blitzResultOpen}
        onClose={() => setBlitzResultOpen(false)}
        title={t('blitz.over')}
        className="modal--blitz-result"
      >
        <div className="blitz-summary">
          <div className="blitz-summary__score">{blitzScore}</div>
          <div className="blitz-summary__unit">{t('blitz.points')}</div>
          <div className="blitz-summary__metrics">
            <div><b>{blitzSolved}</b><span>{t('blitz.words')}</span></div>
            <div><b>{blitzDuration}s</b><span>{t('blitz.duration')}</span></div>
          </div>
          {blitzLastWord && (
            <div className="blitz-summary__answer">
              <span>{t('blitz.lastWord')}</span>
              <b>{blitzLastWord.toLocaleUpperCase('az')}</b>
            </div>
          )}
          <div className="blitz-summary__actions">
            <button type="button" className="btn btn--primary" onClick={restartBlitz}>
              {t('blitz.playAgain')}
            </button>
            <button type="button" className="btn btn--secondary" onClick={onShareBlitz}>
              {t('share.button')}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setBlitzResultOpen(false)
                setLeaderboardOpen(true)
              }}
            >
              {t('lb.title')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
    </I18nProvider>
  )
}
