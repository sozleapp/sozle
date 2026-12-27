import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ALL_LENGTHS, DEFAULT_LENGTH, DEFAULT_ENABLED } from '../lib/lengths'
import {
  loadDictionary,
  getDefaultAnswers,
  getAnswers,
  getAllWords,
  isDefaultAnswer,
} from '../lib/dictionary'
import {
  fetchOverrides,
  setDecision,
  verifySecret,
  supabaseConfigured,
  fetchMissingWords,
  resolveMissingWord,
  fetchLengthConfig,
  setLengthEnabled,
  fetchAutoCleanEnabled,
  setAutoCleanEnabled,
  cleanMissingWords,
  autoCleanMissing,
  type Decision,
  type OverrideMap,
  type MissingWord,
  type LengthConfig,
} from '../lib/overrides'
import { fetchSchedule, saveScheduledWord, removeScheduledWord, type ScheduledWord } from '../lib/schedule'
import { azUpper, azLower, isAzLetter } from '../lib/az'
import { loadSettings } from '../lib/storage'
import { fetchAnalytics, type AnalyticsSummary } from '../lib/analytics'
import { getDailyWord } from '../lib/daily'
import { LogoMark } from '../components/LogoMark'
import './admin.css'

const SESSION_KEY = 'sozle:admin:v1'
const MIN_LEN = Math.min(...ALL_LENGTHS)
const MAX_LEN = Math.max(...ALL_LENGTHS)

function aztDateKey(offsetDays = 0): string {
  const now = new Date(Date.now() + 4 * 60 * 60 * 1000 + offsetDays * 86_400_000)
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`
}

type AdminIconName = 'dictionary' | 'requests' | 'lengths' | 'calendar' | 'analytics'

function AdminNavIcon({ name }: { name: AdminIconName }) {
  const common = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg className="admin-nav-icon" viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true">
      {name === 'dictionary' && <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" {...common} /><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5v-16Z" {...common} /></>}
      {name === 'requests' && <><path d="M4 5h16v12H6l-2 3V5Z" {...common} /><path d="M8 9h8M8 13h5" {...common} /></>}
      {name === 'lengths' && <><path d="M4 7h10M4 12h16M4 17h7" {...common} /><circle cx="17" cy="7" r="2" {...common} /><circle cx="14" cy="17" r="2" {...common} /></>}
      {name === 'calendar' && <><rect x="3" y="5" width="18" height="16" rx="3" {...common} /><path d="M3 10h18M8 3v4M16 3v4" {...common} /><path d="m8 15 2 2 5-5" {...common} /></>}
      {name === 'analytics' && <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...common} /><path d="m4 7 5-4 6 6 5-5" {...common} /></>}
    </svg>
  )
}

export default function Admin() {
  const configured = supabaseConfigured()

  const [ready, setReady] = useState(false)
  // Session survives a refresh but NOT closing the tab: the secret lives in
  // sessionStorage (per-tab, wiped on close), never in persistent localStorage
  // where anyone at the machine could read it later.
  const [secret, setSecret] = useState(() =>
    configured ? sessionStorage.getItem(SESSION_KEY) ?? '' : '',
  )
  const [unlocked, setUnlocked] = useState(
    () => !configured || Boolean(sessionStorage.getItem(SESSION_KEY)),
  )
  const [pw, setPw] = useState('')
  const [pwError, setPwError] = useState('')
  const [verifying, setVerifying] = useState(false)

  const [overrides, setOverrides] = useState<OverrideMap>({})
  const [length, setLength] = useState(DEFAULT_LENGTH)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'pool' | 'rejected' | 'approved' | 'blocked'>('all')
  const [page, setPage] = useState(0)
  const [revealBlocked, setRevealBlocked] = useState(false)
  const [browseAll, setBrowseAll] = useState(false)
  const [sortBy, setSortBy] = useState<'az' | 'status'>('az')
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [undoAction, setUndoAction] = useState<
    { label: string; changes: { word: string; before?: Decision }[] } | null
  >(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState('')

  const [view, setView] = useState<'words' | 'requests' | 'lengths' | 'schedule' | 'analytics'>('words')
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [schedule, setSchedule] = useState<ScheduledWord[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleDay, setScheduleDay] = useState(() => aztDateKey())
  const [scheduleLen, setScheduleLen] = useState(DEFAULT_LENGTH)
  const [scheduleWord, setScheduleWord] = useState('')
  const [scheduleBusy, setScheduleBusy] = useState(false)
  const [analyticsInfoOpen, setAnalyticsInfoOpen] = useState(false)
  const [missing, setMissing] = useState<MissingWord[]>([])
  const [missingLoading, setMissingLoading] = useState(false)
  const [missingLoaded, setMissingLoaded] = useState(false)
  const [missingBusy, setMissingBusy] = useState<string | null>(null)
  const [lengthCfg, setLengthCfg] = useState<LengthConfig>({})
  const [lengthBusy, setLengthBusy] = useState<number | null>(null)
  const [autoClean, setAutoClean] = useState(true)
  const [cleanTries, setCleanTries] = useState(2)
  const [cleaning, setCleaning] = useState(false)

  const showToast = useCallback((m: string) => {
    setToast(m)
    window.setTimeout(() => setToast((t) => (t === m ? '' : t)), 2200)
  }, [])

  const loadMissing = useCallback(() => {
    setMissingLoading(true)
    // Opportunistically apply the auto-cleanup rule, then load the list + config.
    autoCleanMissing()
      .catch(() => {})
      .then(() => Promise.all([fetchMissingWords(), fetchAutoCleanEnabled().catch(() => true)]))
      .then(([words, auto]) => {
        setMissing(words)
        setAutoClean(auto)
      })
      .catch(() => showToast('İstəkləri yükləmək alınmadı'))
      .finally(() => {
        setMissingLoading(false)
        setMissingLoaded(true)
      })
  }, [showToast])

  // The game locks body scrolling globally; the admin panel is a normal
  // document that should scroll as a whole page.
  useEffect(() => {
    document.body.classList.add('admin-scroll')
    return () => document.body.classList.remove('admin-scroll')
  }, [])

  useEffect(() => {
    const s = loadSettings()
    document.documentElement.dataset.theme = s.theme
    document.documentElement.style.colorScheme = s.theme === 'dark' ? 'dark' : 'light'
    loadDictionary().then(() => setReady(true))
    // One-time migration: older builds kept the secret in persistent
    // localStorage — scrub it if present.
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
    // Validate a restored session in the background; drop it only if the DB
    // actively REJECTS it. A thrown error (transient/unreachable) is ignored so
    // a network blip doesn't log the admin out mid-session.
    if (configured && sessionStorage.getItem(SESSION_KEY)) {
      verifySecret(sessionStorage.getItem(SESSION_KEY)!)
        .then((ok) => {
          if (!ok) {
            sessionStorage.removeItem(SESSION_KEY)
            setSecret('')
            setUnlocked(false)
          }
        })
        .catch(() => {
          /* RPC error — keep the session; the unlock flow surfaces DB issues */
        })
    }
  }, [configured])

  useEffect(() => {
    if (!unlocked) return
    fetchOverrides()
      .then(setOverrides)
      .catch(() => showToast('Qərarları yükləmək alınmadı'))
    fetchLengthConfig()
      .then(setLengthCfg)
      .catch(() => {})
    loadMissing() // populate the İstəklər badge up front
  }, [unlocked, showToast, loadMissing])

  const lengthEnabled = (n: number) => lengthCfg[n] ?? DEFAULT_ENABLED.includes(n)

  const toggleLength = async (n: number) => {
    const next = !lengthEnabled(n)
    setLengthBusy(n)
    try {
      await setLengthEnabled(n, next, secret)
      setLengthCfg((prev) => ({ ...prev, [n]: next }))
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    } finally {
      setLengthBusy(null)
    }
  }

  const unlock = async (e: FormEvent) => {
    e.preventDefault()
    setVerifying(true)
    setPwError('')
    let ok = false
    try {
      ok = await verifySecret(pw)
    } catch {
      // The RPC itself failed (function/table missing or DB unreachable) — not a
      // wrong password. Tell the admin to (re-)run the schema.
      setVerifying(false)
      setPwError('Server xətası: supabase/schema.sql-i yenidən işlədin (verify_admin_secret / admin_secret).')
      return
    }
    setVerifying(false)
    if (ok) {
      setSecret(pw)
      setUnlocked(true)
      try {
        sessionStorage.setItem(SESSION_KEY, pw)
      } catch {
        /* ignore */
      }
    } else {
      setPwError('Yanlış parol')
    }
  }

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY)
    setSecret('')
    setPw('')
    setUnlocked(false)
  }

  const save = useCallback(
    async (word: string, decision: Decision | 'clear'): Promise<boolean> => {
      const before = overrides[word]
      setBusy(word)
      try {
        await setDecision(word, [...word].length, decision, secret)
        setOverrides((prev) => {
          const next = { ...prev }
          if (decision === 'clear') delete next[word]
          else next[word] = decision
          return next
        })
        setUndoAction({ label: azUpper(word), changes: [{ word, before }] })
        return true
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Yadda saxlamaq alınmadı')
        return false
      } finally {
        setBusy(null)
      }
    },
    [secret, overrides, showToast],
  )

  const undoLast = async () => {
    if (!undoAction || bulkBusy) return
    setBulkBusy(true)
    try {
      for (const change of undoAction.changes) {
        await setDecision(
          change.word,
          [...change.word].length,
          change.before ?? 'clear',
          secret,
        )
      }
      setOverrides((prev) => {
        const next = { ...prev }
        for (const change of undoAction.changes) {
          if (change.before) next[change.word] = change.before
          else delete next[change.word]
        }
        return next
      })
      showToast(`Geri qaytarıldı: ${undoAction.label}`)
      setUndoAction(null)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Geri qaytarmaq alınmadı')
    } finally {
      setBulkBusy(false)
    }
  }

  const applyBulkDecision = async (decision: Decision | 'clear') => {
    const words = [...selected]
    if (!words.length || bulkBusy) return
    const changes = words.map((word) => ({ word, before: overrides[word] }))
    setBulkBusy(true)
    let applied = 0
    try {
      for (const word of words) {
        await setDecision(word, [...word].length, decision, secret)
        applied++
      }
      setOverrides((prev) => {
        const next = { ...prev }
        for (const word of words) {
          if (decision === 'clear') delete next[word]
          else next[word] = decision
        }
        return next
      })
      setUndoAction({ label: `${applied} söz`, changes })
      setSelected(new Set())
      showToast(`${applied} söz yeniləndi`)
    } catch (err) {
      setOverrides(await fetchOverrides().catch(() => overrides))
      showToast(err instanceof Error ? err.message : `${applied}/${words.length} tətbiq olundu`)
    } finally {
      setBulkBusy(false)
    }
  }

  // Add a brand-new word (not in any source list). It's auto-bucketed by its
  // letter count and approved, so it becomes both a valid guess and an answer.
  const [newWord, setNewWord] = useState('')
  const addWord = async (e: FormEvent) => {
    e.preventDefault()
    const w = azLower(newWord.trim())
    const len = [...w].length
    if (!w || ![...w].every(isAzLetter)) {
      showToast('Yalnız Azərbaycan hərfləri istifadə edin')
      return
    }
    if (len < MIN_LEN || len > MAX_LEN) {
      showToast(`Söz ${MIN_LEN}–${MAX_LEN} hərf olmalıdır`)
      return
    }
    if (isDefaultAnswer(w, len) && overrides[w] !== 'rejected') {
      showToast(`"${azUpper(w)}" artıq hovuzdadır`)
      setLength(len)
      setNewWord('')
      return
    }
    const ok = await save(w, 'approved')
    if (!ok) return
    setLength(len)
    setQuery('')
    setFilter('approved')
    setNewWord('')
    showToast(`"${azUpper(w)}" əlavə edildi (${len} hərf)`)
  }

  // Bulk-block a pasted list of words (slurs/profanity). Any separator works.
  const [blockText, setBlockText] = useState('')
  const [blocking, setBlocking] = useState(false)
  const bulkBlock = async () => {
    const words = [...new Set(blockText.split(/[\s,;]+/).map((w) => azLower(w.trim())).filter(Boolean))]
    const valid = words.filter((w) => [...w].every(isAzLetter) && [...w].length >= MIN_LEN && [...w].length <= MAX_LEN)
    if (valid.length === 0) {
      showToast('Bloklanacaq düzgün söz yoxdur')
      return
    }
    setBlocking(true)
    let done = 0
    try {
      for (const w of valid) {
        await setDecision(w, [...w].length, 'blocked', secret)
        done++
      }
      setOverrides(await fetchOverrides())
      setBlockText('')
      setFilter('blocked')
      showToast(`${done} söz bloklandı${valid.length !== words.length ? ` (${words.length - valid.length} keçildi)` : ''}`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    } finally {
      setBlocking(false)
    }
  }

  // Load the missing-word requests the first time that tab is opened.
  useEffect(() => {
    if (view === 'requests' && unlocked && !missingLoaded) loadMissing()
  }, [view, unlocked, missingLoaded, loadMissing])

  const refreshAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      setAnalytics(await fetchAnalytics(secret))
    } catch {
      showToast('Analitikanı yükləmək alınmadı')
    } finally {
      setAnalyticsLoading(false)
    }
  }, [secret, showToast])

  // Load the analytics dashboard when its tab opens (refetch each open).
  useEffect(() => {
    if (view === 'analytics' && unlocked) void refreshAnalytics()
  }, [view, unlocked, refreshAnalytics])

  const exportAnalytics = useCallback(() => {
    if (!analytics) return
    const quote = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const rows: (string | number)[][] = [
      ['Sözlə analitika ixracı', new Date().toLocaleString('az-AZ')],
      [],
      ['Metrika', 'Dəyər'],
      ['Ümumi oyun', analytics.totalPlays],
      ['Fərqli oyunçu', analytics.distinctPlayers],
      ['Qazanma faizi', `${Math.round(analytics.winRate * 100)}%`],
      ['Başlama faizi', `${Math.round(analytics.funnel.startRate * 100)}%`],
      ['Tamamlama faizi', `${Math.round(analytics.funnel.completionRate * 100)}%`],
      ['14 günlük geri dönüş', `${Math.round(analytics.retention * 100)}%`],
      ['Orta sessiya (dəq)', analytics.avgSessionMin],
      [],
      ['Tarix', 'Oyun', 'Oyunçu'],
      ...analytics.days.map((day) => [day.d, day.plays, day.players]),
      [],
      ['Rejim', 'Oyun', 'Qazanma faizi'],
      ...analytics.modes.map((item) => [item.mode, item.plays, `${Math.round(item.winRate * 100)}%`]),
    ]
    const blob = new Blob(['\ufeff' + rows.map((row) => row.map(quote).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `sozle-analytics-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    showToast('Analitika CSV olaraq ixrac edildi')
  }, [analytics, showToast])

  const exportAdminBackup = useCallback(() => {
    const payload = {
      product: 'Sözlə',
      exportedAt: new Date().toISOString(),
      overrides,
      lengthConfig: lengthCfg,
      scheduledWords: schedule,
      missingWordRequests: missing,
      analytics,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `sozle-admin-backup-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    showToast('Tam idarəetmə backup-ı endirildi')
  }, [overrides, lengthCfg, schedule, missing, analytics, showToast])

  useEffect(() => {
    if (view !== 'schedule' || !unlocked) return
    setScheduleLoading(true)
    fetchSchedule()
      .then(setSchedule)
      .catch(() => showToast('Gündəlik planı yükləmək alınmadı'))
      .finally(() => setScheduleLoading(false))
  }, [view, unlocked, showToast])

  const scheduleWarnings = useMemo(() => {
    const word = azLower(scheduleWord.trim())
    const warnings: string[] = []
    if (!word) return warnings
    if (![...word].every(isAzLetter)) warnings.push('Yalnız Azərbaycan hərflərindən istifadə edin')
    if ([...word].length !== scheduleLen) warnings.push(`Söz ${scheduleLen} hərfli olmalıdır`)
    if (overrides[word] === 'blocked') warnings.push('Bu söz bloklanıb və oyunda qəbul edilmir')
    if (ready && !getAnswers(scheduleLen).includes(word)) warnings.push('Söz aktiv cavab hovuzunda deyil')
    const duplicate = schedule.find((row) => row.word === word && row.len === scheduleLen && row.day !== scheduleDay)
    if (duplicate) warnings.push(`Təkrar: bu söz ${duplicate.day} tarixində artıq planlanıb`)
    return warnings
  }, [scheduleWord, scheduleLen, scheduleDay, schedule, overrides, ready])

  const scheduleDays = useMemo(() => Array.from({ length: 14 }, (_, offset) => {
    const day = aztDateKey(offset)
    const override = schedule.find((row) => row.day === day && row.len === scheduleLen)
    const instant = new Date(`${day}T08:01:00.000Z`)
    return {
      day,
      word: override?.word ?? getDailyWord(scheduleLen, instant),
      scheduled: Boolean(override),
      today: offset === 0,
    }
  }), [schedule, scheduleLen])

  const saveDailySchedule = async (e: FormEvent) => {
    e.preventDefault()
    const word = azLower(scheduleWord.trim())
    if (!word || scheduleWarnings.length) return
    setScheduleBusy(true)
    try {
      const entry = { day: scheduleDay, len: scheduleLen, word }
      await saveScheduledWord(entry, secret)
      setSchedule((previous) => [...previous.filter((row) => !(row.day === entry.day && row.len === entry.len)), entry]
        .sort((a, b) => a.day.localeCompare(b.day) || a.len - b.len))
      setScheduleWord('')
      showToast(`${scheduleDay} · ${scheduleLen} hərf üçün “${azUpper(word)}” yadda saxlanıldı`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Planı saxlamaq alınmadı')
    } finally {
      setScheduleBusy(false)
    }
  }

  const clearDailySchedule = async (entry: ScheduledWord) => {
    setScheduleBusy(true)
    try {
      await removeScheduledWord(entry.day, entry.len, secret)
      setSchedule((previous) => previous.filter((row) => !(row.day === entry.day && row.len === entry.len)))
      showToast('Xüsusi seçim silindi — avtomatik söz bərpa olundu')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silmək alınmadı')
    } finally {
      setScheduleBusy(false)
    }
  }

  // Approve a requested word (add it to the pool) then clear the request.
  const approveMissing = async (m: MissingWord) => {
    setMissingBusy(m.word)
    try {
      await setDecision(m.word, m.len, 'approved', secret)
      await resolveMissingWord(m.word, secret)
      setMissing((prev) => prev.filter((x) => x.word !== m.word))
      setOverrides((prev) => ({ ...prev, [m.word]: 'approved' }))
      showToast(`"${azUpper(m.word)}" əlavə edildi`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    } finally {
      setMissingBusy(null)
    }
  }

  const toggleAutoClean = async () => {
    const next = !autoClean
    setAutoClean(next)
    try {
      await setAutoCleanEnabled(next, secret)
    } catch (err) {
      setAutoClean(!next)
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    }
  }

  const cleanNow = async () => {
    const max = Math.max(0, Math.floor(cleanTries) || 0)
    setCleaning(true)
    try {
      const n = await cleanMissingWords(max, secret)
      setMissing((prev) => prev.filter((m) => m.tries > max))
      showToast(`${n} söz silindi (≤${max} cəhd)`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    } finally {
      setCleaning(false)
    }
  }

  // ---- CSV import/export (offline editing) ---------------------------------
  // Download -> edit in Excel/Sheets -> upload. Uploads are DIFFS: only rows
  // whose status actually changes fire a write, so re-uploading an unedited
  // file is a no-op and partial files are safe.
  const [csvBusy, setCsvBusy] = useState(false)
  const [csvPreview, setCsvPreview] = useState<{
    file: File
    total: number
    valid: number
    changes: number
    duplicates: string[]
    errors: string[]
    sample: { word: string; status: string; result: string }[]
  } | null>(null)

  const downloadCsv = (name: string, rows: (string | number)[][]) => {
    const csv = rows.map((r) => r.join(',')).join('\r\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const parseCsv = (text: string): string[][] =>
    text
      .replace(/^﻿/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.split(/[,;\t]/).map((c) => c.trim()))

  const today = () => new Date().toISOString().slice(0, 10)

  const previewWordsCsv = async (file: File) => {
    const rows = parseCsv(await file.text())
    const seen = new Set<string>()
    const duplicates: string[] = []
    const errors: string[] = []
    const sample: { word: string; status: string; result: string }[] = []
    let total = 0
    let valid = 0
    let changes = 0
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]
      const word = azLower(row[0] ?? '')
      if (!word || word === 'söz') continue
      total++
      const len = [...word].length
      const status = azLower(row[row.length - 1] ?? '') || 'pool'
      if (seen.has(word)) duplicates.push(`${index + 1}: ${azUpper(word)}`)
      seen.add(word)
      if (![...word].every(isAzLetter) || len < MIN_LEN || len > MAX_LEN) {
        errors.push(`${index + 1}: “${row[0]}” düzgün Azərbaycan sözü deyil`)
        continue
      }
      if (!['pool', 'hovuzda', 'approved', 'əlavə', 'add', 'rejected', 'rədd', 'blocked', 'bloklu', 'blok'].includes(status)) {
        errors.push(`${index + 1}: “${status}” statusu tanınmır`)
        continue
      }
      valid++
      const current = overrides[word]
      const isDefault = isDefaultAnswer(word, len)
      let willChange = false
      if (status === 'pool' || status === 'hovuzda') willChange = Boolean(current)
      else if (status === 'approved' || status === 'əlavə' || status === 'add') willChange = isDefault ? current === 'rejected' : current !== 'approved'
      else if (status === 'rejected' || status === 'rədd') willChange = isDefault ? current !== 'rejected' : current === 'approved'
      else willChange = current !== 'blocked'
      if (willChange) changes++
      if (sample.length < 8) sample.push({ word: azUpper(word), status, result: willChange ? 'Dəyişəcək' : 'Dəyişmir' })
    }
    setCsvPreview({ file, total, valid, changes, duplicates, errors, sample })
  }

  /** Words DB: every answer-eligible word across all lengths + its status,
      plus any override word (approved extra / blocked) not already listed. */
  const exportWordsCsv = () => {
    const rows: (string | number)[][] = [['söz', 'hərf', 'status']]
    const seen = new Set<string>()
    for (const len of ALL_LENGTHS) {
      for (const w of getDefaultAnswers(len)) {
        rows.push([w, len, overrides[w] ?? 'pool'])
        seen.add(w)
      }
    }
    for (const [w, d] of Object.entries(overrides)) {
      if (!seen.has(w)) rows.push([w, [...w].length, d]) // approved extras + blocked
    }
    downloadCsv(`sozle-sozler-${today()}.csv`, rows)
  }

  /** Words DB upload: apply status changes / new rows from an edited CSV.
      Statuses: pool (in rotation, no override) / approved / rejected. */
  const importWordsCsv = async (file: File) => {
    setCsvBusy(true)
    try {
      const rows = parseCsv(await file.text())
      type Job = { word: string; len: number; decision: Decision | 'clear' }
      const jobs: Job[] = []
      let errors = 0
      for (const row of rows) {
        const w = azLower(row[0] ?? '')
        const len = [...w].length
        if (!w || w === 'söz') continue // header / blank
        if (![...w].every(isAzLetter) || len < MIN_LEN || len > MAX_LEN) {
          errors++
          continue
        }
        const status = azLower(row[row.length - 1] ?? '')
        const cur = overrides[w] // undefined | approved | rejected
        const isDef = isDefaultAnswer(w, len)
        if (status === 'pool' || status === 'hovuzda' || status === '') {
          if (cur) jobs.push({ word: w, len, decision: 'clear' })
        } else if (status === 'approved' || status === 'əlavə' || status === 'add') {
          if (isDef) {
            if (cur === 'rejected') jobs.push({ word: w, len, decision: 'clear' })
          } else if (cur !== 'approved') {
            jobs.push({ word: w, len, decision: 'approved' })
          }
        } else if (status === 'rejected' || status === 'rədd') {
          if (isDef) {
            if (cur !== 'rejected') jobs.push({ word: w, len, decision: 'rejected' })
          } else if (cur === 'approved') {
            jobs.push({ word: w, len, decision: 'clear' })
          }
        } else if (status === 'blocked' || status === 'bloklu' || status === 'blok') {
          if (cur !== 'blocked') jobs.push({ word: w, len, decision: 'blocked' })
        } else {
          errors++
        }
      }
      let applied = 0
      for (const j of jobs) {
        await setDecision(j.word, j.len, j.decision, secret)
        applied++
        if (applied % 25 === 0) showToast(`${applied}/${jobs.length} tətbiq olunur…`)
      }
      // Re-sync from the source of truth once, instead of patching per row.
      setOverrides(await fetchOverrides())
      showToast(
        applied === 0 && errors === 0
          ? 'Dəyişiklik yoxdur'
          : `${applied} dəyişiklik tətbiq olundu${errors ? `, ${errors} sətir xətalı` : ''}`,
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'CSV oxumaq alınmadı')
    } finally {
      setCsvBusy(false)
    }
  }

  /** Requests: full list with an empty "əməl" column to fill in offline. */
  const exportMissingCsv = () => {
    const rows: (string | number)[][] = [['söz', 'hərf', 'cəhd', 'əməl']]
    for (const m of missing) rows.push([m.word, m.len, m.tries, ''])
    downloadCsv(`sozle-isteklar-${today()}.csv`, rows)
  }

  /** Requests upload: əməl = "əlavə" (add to pool) or "sil" (dismiss). */
  const importMissingCsv = async (file: File) => {
    setCsvBusy(true)
    try {
      const rows = parseCsv(await file.text())
      let added = 0
      let removed = 0
      let errors = 0
      for (const row of rows) {
        const w = azLower(row[0] ?? '')
        if (!w || w === 'söz') continue
        const action = azLower(row[row.length - 1] ?? '')
        if (!action) continue // untouched row
        const len = Number(row[1]) || [...w].length
        try {
          if (action === 'əlavə' || action === 'elave' || action === 'add' || action === '+') {
            await setDecision(w, len, 'approved', secret)
            await resolveMissingWord(w, secret)
            added++
          } else if (action === 'sil' || action === 'delete' || action === '-') {
            await resolveMissingWord(w, secret)
            removed++
          } else {
            errors++
          }
        } catch {
          errors++
        }
      }
      loadMissing()
      if (added) setOverrides(await fetchOverrides())
      showToast(
        added || removed
          ? `${added} əlavə edildi, ${removed} silindi${errors ? `, ${errors} xəta` : ''}`
          : 'Əməl sütunu boşdur — dəyişiklik yoxdur',
      )
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'CSV oxumaq alınmadı')
    } finally {
      setCsvBusy(false)
    }
  }

  /** Shared file-picker helper for the two upload buttons. */
  const pickCsv = (onFile: (f: File) => void) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.csv,text/csv'
    input.onchange = () => {
      const f = input.files?.[0]
      if (f) onFile(f)
    }
    input.click()
  }

  // Dismiss a request without adding it.
  const dismissMissing = async (m: MissingWord) => {
    setMissingBusy(m.word)
    try {
      await resolveMissingWord(m.word, secret)
      setMissing((prev) => prev.filter((x) => x.word !== m.word))
      showToast(`"${azUpper(m.word)}" silindi`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alınmadı')
    } finally {
      setMissingBusy(null)
    }
  }

  const candidates = useMemo(
    () => (ready ? [...getDefaultAnswers(length)].sort((a, b) => a.localeCompare(b, 'az')) : []),
    [ready, length],
  )

  const approvedExtras = useMemo(
    () =>
      Object.keys(overrides).filter(
        (w) => overrides[w] === 'approved' && [...w].length === length && !isDefaultAnswer(w, length),
      ),
    [overrides, length],
  )

  // Words the admin has explicitly acted on for this length (approved extras
  // and blocked words may not be in the default candidate list).
  const overrideExtras = useMemo(
    () =>
      Object.keys(overrides).filter(
        (w) => [...w].length === length && !isDefaultAnswer(w, length),
      ),
    [overrides, length],
  )

  const rows = useMemo(() => {
    if (!ready) return []
    const q = azLower(query.trim())
    let source: string[]
    if (q) {
      // Search the full guess pool + any blocked words (removed from the pool).
      const blockedHits = Object.keys(overrides).filter(
        (w) => overrides[w] === 'blocked' && [...w].length === length && w.includes(q),
      )
      source = [...new Set([...getAllWords(length).filter((w) => w.includes(q)), ...blockedHits])].sort(
        (a, b) => a.localeCompare(b, 'az'),
      )
    } else if (browseAll) {
      const blockedWords = Object.keys(overrides).filter(
        (w) => overrides[w] === 'blocked' && [...w].length === length,
      )
      source = [...new Set([...getAllWords(length), ...blockedWords, ...overrideExtras])]
    } else if (filter === 'blocked' || filter === 'approved' || filter === 'rejected') {
      // Status-only filters: source straight from the overrides for this length.
      source = [...candidates, ...overrideExtras]
    } else {
      source = [...candidates, ...approvedExtras]
    }
    const inPool = (w: string) =>
      overrides[w] === 'approved' || (isDefaultAnswer(w, length) && overrides[w] === undefined)
    const filtered = [...new Set(source)]
      .filter((w) => {
        if (filter === 'rejected') return overrides[w] === 'rejected'
        if (filter === 'approved') return overrides[w] === 'approved'
        if (filter === 'blocked') return overrides[w] === 'blocked'
        if (filter === 'pool') return inPool(w)
        return true
      })
    if (sortBy === 'status') {
      const rank = (w: string) =>
        overrides[w] === 'blocked'
          ? 4
          : overrides[w] === 'rejected'
            ? 3
            : overrides[w] === 'approved'
              ? 1
              : isDefaultAnswer(w, length)
                ? 0
                : 2
      filtered.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'az'))
    } else {
      filtered.sort((a, b) => a.localeCompare(b, 'az'))
    }
    return filtered
  }, [ready, query, length, candidates, approvedExtras, overrideExtras, overrides, filter, browseAll, sortBy])

  const stats = useMemo(() => {
    const rejected = candidates.filter((w) => overrides[w] === 'rejected').length
    const blocked = Object.keys(overrides).filter(
      (w) => overrides[w] === 'blocked' && [...w].length === length,
    ).length
    const effective = candidates.filter((w) => !overrides[w] || overrides[w] === 'approved').length + approvedExtras.length
    return { candidates: candidates.length, rejected, blocked, extras: approvedExtras.length, effective }
  }, [candidates, approvedExtras, overrides, length])

  // Whole-database overview (all lengths) for the analytics dashboard: a single
  // glance at the real content health, not just the currently-selected length.
  const contentTotals = useMemo(() => {
    if (!ready) return { answers: 0, effective: 0, blocked: 0, extras: 0, rejected: 0, activeLengths: 0 }
    let answers = 0
    let effective = 0
    for (const n of ALL_LENGTHS) {
      const def = getDefaultAnswers(n)
      answers += def.length
      effective += def.filter((w) => !overrides[w] || overrides[w] === 'approved').length
    }
    const vals = Object.entries(overrides)
    const blocked = vals.filter(([, v]) => v === 'blocked').length
    const rejected = vals.filter(([, v]) => v === 'rejected').length
    // approved extras = approved words that aren't default answers of their length
    const extras = vals.filter(
      ([w, v]) => v === 'approved' && !isDefaultAnswer(w, [...w].length),
    ).length
    effective += extras
    const activeLengths = ALL_LENGTHS.filter((n) => lengthEnabled(n)).length
    return { answers, effective, blocked, extras, rejected, activeLengths }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, overrides, lengthCfg])

  // Word-table pagination (mockup 1f): 50 rows per page, reset on any refilter.
  const PAGE_SIZE = 50
  useEffect(() => {
    setPage(0)
    setSelected(new Set())
  }, [query, filter, length, browseAll, sortBy])
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  if (!unlocked) {
    return (
      <div className="admin admin--gate">
        <form className="gate" onSubmit={unlock}>
          <a className="gate__brand" href="/" aria-label="Sözlə ana səhifəsi">
            <span className="brand__mark"><LogoMark /></span>
            <span>Sözlə · Admin</span>
          </a>
          <p className="gate__hint">Söz hovuzunu idarə etmək üçün parolu daxil edin.</p>
          <input
            className="gate__input"
            type="password"
            value={pw}
            autoFocus
            placeholder="Admin parolu"
            onChange={(e) => setPw(e.target.value)}
          />
          {pwError && <div className="gate__error">{pwError}</div>}
          <button className="btn btn--primary" type="submit" disabled={verifying || !pw}>
            {verifying ? 'Yoxlanılır…' : 'Kilidi aç'}
          </button>
          <a className="gate__back" href="./">
            ← Oyuna qayıt
          </a>
        </form>
      </div>
    )
  }

  return (
    <div className="admin">
      <header className="admin__head">
        <div className="admin__title">
          <a className="brand__home" href="/" aria-label="Sözlə ana səhifəsi">
            <span className="brand__mark"><LogoMark /></span>
            <span className="brand__name">Sözlə</span>
          </a>
          <span className="admin__title-label">İdarə paneli</span>
        </div>
        <div className="admin__head-right">
          <button
            type="button"
            className="admin__undo"
            onClick={undoLast}
            disabled={!undoAction || bulkBusy}
            title={undoAction ? `${undoAction.label} əməlini geri qaytar` : 'Geri qaytarılacaq əməl yoxdur'}
          >
            ↶ <span>Geri al</span>
          </button>
          <span className={`admin__mode ${configured ? 'is-live' : 'is-local'}`}>
            {configured ? 'Supabase · canlı' : 'Lokal rejim'}
          </span>
          <a className="admin__link" href="./">
            ← Oyuna qayıt
          </a>
          {configured && (
            <button className="admin__link admin__link--out" onClick={logout}>
              Çıxış
            </button>
          )}
        </div>
      </header>

      {!configured && (
        <div className="admin__notice">
          Supabase qoşulmayıb — dəyişikliklər yalnız bu brauzerdə saxlanılır. Paylaşılan baza üçün{' '}
          <code>.env</code>-də <code>VITE_SUPABASE_URL</code> və <code>VITE_SUPABASE_ANON_KEY</code>{' '}
          təyin edin (bax <code>supabase/schema.sql</code>).
        </div>
      )}

      <div className="admin__tabs">
        <button
          className={`admin__tab${view === 'words' ? ' is-active' : ''}`}
          onClick={() => setView('words')}
        >
          <AdminNavIcon name="dictionary" /> Lüğət
        </button>
        <button
          className={`admin__tab${view === 'requests' ? ' is-active' : ''}`}
          onClick={() => setView('requests')}
        >
          <AdminNavIcon name="requests" /> İstəklər
          {missing.length > 0 && <span className="admin__tab-badge">{missing.length}</span>}
        </button>
        <button
          className={`admin__tab${view === 'lengths' ? ' is-active' : ''}`}
          onClick={() => setView('lengths')}
        >
          <AdminNavIcon name="lengths" /> Uzunluqlar
        </button>
        <button
          className={`admin__tab${view === 'schedule' ? ' is-active' : ''}`}
          onClick={() => setView('schedule')}
        >
          <AdminNavIcon name="calendar" /> Gündəlik plan
        </button>
        <button
          className={`admin__tab${view === 'analytics' ? ' is-active' : ''}`}
          onClick={() => setView('analytics')}
        >
          <AdminNavIcon name="analytics" /> Analitika
        </button>
      </div>

      {view === 'words' && (
        <>
        <div className="admin__stats">
          <div className="astat">
            <b>{stats.candidates}</b>
            <span>Namizəd</span>
          </div>
          <div className="astat astat--pool">
            <b>{stats.effective}</b>
            <span>Hovuzda</span>
          </div>
          <div className="astat astat--add">
            <b>{stats.extras}</b>
            <span>Əlavə edilib</span>
          </div>
          <div className="astat astat--rej">
            <b>{stats.rejected}</b>
            <span>Rədd edilib</span>
          </div>
          <div className="astat astat--block">
            <b>{stats.blocked}</b>
            <span>Bloklu</span>
          </div>
        </div>

        <div className="admin__control-panel">
        <div className="admin__toolbar">
          <input
            className="admin__search"
            placeholder="Söz axtar…  (bütün lüğət)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="admin__filters">
            {(['all', 'pool', 'approved', 'rejected', 'blocked'] as const).map((f) => (
              <button
                key={f}
                className={`admin__filter admin__filter--${f}${filter === f ? ' is-active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all'
                  ? 'Hamısı'
                  : f === 'pool'
                    ? 'Hovuzda'
                    : f === 'approved'
                      ? 'Əlavə'
                      : f === 'rejected'
                        ? 'Rədd'
                        : 'Bloklu'}
              </button>
            ))}
          </div>
          <select
            className="admin__sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'az' | 'status')}
            aria-label="Sıralama"
          >
            <option value="az">A–Z sırala</option>
            <option value="status">Statusa görə</option>
          </select>
        </div>

        <div className="admin__lenrow">
          <span className="admin__lenlbl">HƏRF</span>
          {ALL_LENGTHS.map((n) => (
            <button
              key={n}
              className={`admin__len${n === length ? ' is-active' : ''}${lengthEnabled(n) ? '' : ' is-off'}`}
              title={lengthEnabled(n) ? `${n} hərf` : `${n} hərf — deaktiv`}
              onClick={() => setLength(n)}
            >
              {n}
            </button>
          ))}
          <span className="admin__lennote">üstündən xətt = deaktiv (Uzunluqlar tabından aç)</span>
          <span className="admin__lenspacer" />
          <button
            type="button"
            className={`admin__scope${browseAll ? ' is-active' : ''}`}
            onClick={() => setBrowseAll((v) => !v)}
          >
            {browseAll ? '✓ Bütün lüğət göstərilir' : `Bütün lüğəti göstər (${ready ? getAllWords(length).length : 0})`}
          </button>
          <button
            className="admin__link admin__csvlink"
            onClick={() => setRevealBlocked((v) => !v)}
            title="Bloklu sözləri göstər/gizlət"
          >
            {revealBlocked ? '🙈 Bloklu sözləri gizlət' : '👁 Bloklu sözləri göstər'}
          </button>
          <button className="admin__link admin__csvlink" onClick={exportWordsCsv} disabled={!ready || csvBusy}>
            ⬇ CSV yüklə
          </button>
          <button
            className="admin__link admin__csvlink"
            onClick={() => pickCsv(previewWordsCsv)}
            disabled={!ready || csvBusy}
          >
            {csvBusy ? '⏳ Tətbiq olunur…' : '⬆ CSV qaytar'}
          </button>
        </div>

        <form className="admin__add" onSubmit={addWord}>
          <input
            className="admin__add-input"
            placeholder={`Yeni söz əlavə et (${MIN_LEN}–${MAX_LEN} hərf)…`}
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            spellCheck={false}
            autoCapitalize="none"
          />
          <button
            className="admin__add-btn"
            type="submit"
            disabled={!newWord.trim() || busy !== null}
          >
            + Əlavə et
          </button>
        </form>
        </div>

        <div className="admin__blockcard">
          <div className="admin__blockcard-txt">
            <b>Kütləvi blok</b>
            <span>Təxmin kimi də qadağan olunur</span>
          </div>
          <input
            className="admin__blockinput"
            placeholder="Söyüş sözlərini bura yapışdır (boşluq və ya vergüllə ayır)…"
            value={blockText}
            onChange={(e) => setBlockText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && blockText.trim() && !blocking) {
                e.preventDefault()
                bulkBlock()
              }
            }}
            spellCheck={false}
            autoCapitalize="none"
          />
          <button
            className="admin__blockbtn"
            onClick={bulkBlock}
            disabled={!blockText.trim() || blocking}
          >
            {blocking ? '…' : 'Blokla'}
          </button>
        </div>

        {!ready ? (
          <div className="admin__loading">Yüklənir…</div>
        ) : (
          <>
            {selected.size > 0 && (
              <div className="admin__bulkbar">
                <div className="admin__bulkcount"><b>{selected.size}</b> söz seçildi</div>
                <button type="button" onClick={() => applyBulkDecision('approved')} disabled={bulkBusy}>Təsdiqlə</button>
                <button type="button" onClick={() => applyBulkDecision('rejected')} disabled={bulkBusy}>Rədd et</button>
                <button type="button" className="is-danger" onClick={() => applyBulkDecision('blocked')} disabled={bulkBusy}>Blokla</button>
                <button type="button" onClick={() => applyBulkDecision('clear')} disabled={bulkBusy}>Statusu təmizlə</button>
                <button type="button" className="admin__bulkclose" onClick={() => setSelected(new Set())} aria-label="Seçimi təmizlə">×</button>
              </div>
            )}
            <div className="wtable">
              <div className="wtable__head">
                <label className="wtable__check">
                  <input
                    type="checkbox"
                    checked={pageRows.length > 0 && pageRows.every((word) => selected.has(word))}
                    onChange={(e) => {
                      const next = new Set(selected)
                      for (const word of pageRows) e.target.checked ? next.add(word) : next.delete(word)
                      setSelected(next)
                    }}
                    aria-label="Bu səhifədəki bütün sözləri seç"
                  />
                </label>
                <span>SÖZ</span>
                <span>HƏRF</span>
                <span>STATUS</span>
                <span className="wtable__head-act">ƏMƏLLƏR</span>
              </div>
              {pageRows.map((word) => {
                const decision = overrides[word]
                const candidate = isDefaultAnswer(word, length)
                const blocked = decision === 'blocked'
                const status = blocked
                  ? { cls: 'is-blocked', label: 'Bloklu' }
                  : decision === 'rejected'
                    ? { cls: 'is-rejected', label: 'Rədd edilib' }
                    : decision === 'approved'
                      ? candidate
                        ? { cls: 'is-pool', label: 'Hovuzda' }
                        : { cls: 'is-approved', label: 'Əlavə edilib' }
                      : candidate
                        ? { cls: 'is-pool', label: 'Hovuzda' }
                        : { cls: 'is-guess', label: 'Yalnız təxmin' }
                const inPool = status.cls === 'is-pool' || status.cls === 'is-approved'
                return (
                  <div
                    className={`wtable__row${selected.has(word) ? ' is-selected' : ''}${blocked ? ' wtable__row--blocked' : ''}${decision === 'rejected' ? ' wtable__row--rejected' : ''}`}
                    key={word}
                  >
                    <label className="wtable__check">
                      <input
                        type="checkbox"
                        checked={selected.has(word)}
                        onChange={(e) => {
                          const next = new Set(selected)
                          e.target.checked ? next.add(word) : next.delete(word)
                          setSelected(next)
                        }}
                        aria-label={`${azUpper(word)} seç`}
                      />
                    </label>
                    <span
                      className="wtable__word"
                      title={blocked ? azUpper(word) : undefined}
                    >
                      {blocked && !revealBlocked ? '•'.repeat([...word].length) : azUpper(word)}
                    </span>
                    <span className="wtable__len">{[...word].length}</span>
                    <span>
                      <span className={`wpill ${status.cls}`}>{status.label}</span>
                    </span>
                    <div className="wtable__actions">
                      {blocked ? (
                        <button
                          className="wact"
                          disabled={busy === word}
                          onClick={() => save(word, 'clear')}
                        >
                          Bərpa et
                        </button>
                      ) : (
                        <>
                          {inPool ? (
                            <button
                              className="wact"
                              disabled={busy === word}
                              title="Hovuzdan çıxar (təxmin qalır)"
                              onClick={() => save(word, 'rejected')}
                            >
                              Rədd et
                            </button>
                          ) : (
                            <button
                              className="wact wact--ok"
                              disabled={busy === word}
                              title="Hovuza sal"
                              onClick={() => save(word, 'approved')}
                            >
                              Təsdiqlə
                            </button>
                          )}
                          <button
                            className="wact wact--danger"
                            disabled={busy === word}
                            title="Təxmin kimi də qadağan et (söyüş sözləri)"
                            onClick={() => save(word, 'blocked')}
                          >
                            Blokla
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
              {rows.length === 0 && <div className="admin__empty">Söz tapılmadı.</div>}
            </div>

            <div className="admin__pager">
              <span className="admin__pager-info">
                {rows.length} sözdən {pageRows.length}-i göstərilir · səhifə{' '}
                {safePage + 1} / {pageCount}
              </span>
              {pageCount > 1 && (
                <span className="admin__pager-nav">
                  <button
                    className="admin__pager-btn"
                    disabled={safePage === 0}
                    onClick={() => setPage(0)}
                    aria-label="İlk səhifə"
                  >
                    «
                  </button>
                  <button
                    className="admin__pager-btn"
                    disabled={safePage === 0}
                    onClick={() => setPage(safePage - 1)}
                    aria-label="Əvvəlki səhifə"
                  >
                    ‹
                  </button>
                  <button
                    className="admin__pager-btn"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage(safePage + 1)}
                    aria-label="Növbəti səhifə"
                  >
                    ›
                  </button>
                  <button
                    className="admin__pager-btn"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage(pageCount - 1)}
                    aria-label="Son səhifə"
                  >
                    »
                  </button>
                  <label className="admin__pagejump">
                    <span>Səhifə</span>
                    <input
                      type="number"
                      min={1}
                      max={pageCount}
                      value={safePage + 1}
                      onChange={(e) => setPage(Math.max(0, Math.min(pageCount - 1, Number(e.target.value) - 1)))}
                    />
                  </label>
                </span>
              )}
              <span className="admin__pager-legend">status: pool · approved · rejected · blocked</span>
            </div>
          </>
        )}
        </>
      )}

      {view === 'requests' && (
        <>
          <div className="admin__reqhead">
            <span className="admin__reqcount">{missing.length} istək</span>
            <button
              className="admin__link"
              onClick={exportMissingCsv}
              disabled={missing.length === 0 || csvBusy}
              title="Bütün istəkləri CSV faylı kimi yüklə (əməl sütununu doldurub geri qaytarın)"
            >
              ⬇ CSV
            </button>
            <button
              className="admin__link"
              onClick={() => pickCsv(importMissingCsv)}
              disabled={csvBusy}
              title="Doldurulmuş CSV-ni qaytar: əməl = əlavə / sil"
            >
              {csvBusy ? '⏳…' : '⬆ CSV'}
            </button>
            <button className="admin__link" onClick={loadMissing} disabled={missingLoading}>
              ↻ Yenilə
            </button>
          </div>
          <div className="admin__cleanbar">
            <div className="admin__cleanauto">
              <div className="admin__cleanauto-text">
                <b>Avtomatik təmizlə</b>
                <span>5 gündən sonra ≤2 cəhdli sözlər silinir</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoClean}
                className={`toggle${autoClean ? ' toggle--on' : ''}`}
                onClick={toggleAutoClean}
              >
                <span className="toggle__knob" />
              </button>
            </div>
            <div className="admin__cleannow">
              <span className="admin__cleannow-lbl">İndi təmizlə: ≤</span>
              <input
                type="number"
                min={0}
                className="admin__cleaninput"
                value={cleanTries}
                onChange={(e) => setCleanTries(Number(e.target.value))}
              />
              <span className="admin__cleannow-lbl">cəhd</span>
              <button className="admin__cleanbtn" disabled={cleaning} onClick={cleanNow}>
                {cleaning ? '…' : 'Təmizlə'}
              </button>
            </div>
          </div>
          {missingLoading ? (
            <div className="admin__loading">Yüklənir…</div>
          ) : missing.length === 0 ? (
            <div className="admin__empty">
              Hələ istək yoxdur. Oyunçular siyahıda olmayan sözü sınadıqda burada görünəcək.
            </div>
          ) : (
            <div className="wtable wtable--req">
              <div className="wtable__head">
                <span>SÖZ</span>
                <span>CƏHD</span>
                <span className="wtable__head-act">ƏMƏLLƏR</span>
              </div>
              {[...missing]
                .sort((a, b) => b.tries - a.tries)
                .map((m) => (
                  <div className="wtable__row" key={m.word}>
                    <span className="wtable__word">{azUpper(m.word)}</span>
                    <span>
                      <span className={`req__tries${m.tries >= 5 ? ' req__tries--hot' : ''}`}>
                        {m.tries}×
                      </span>
                    </span>
                    <div className="wtable__actions">
                      <button
                        className="wact wact--ok"
                        title={`"${azUpper(m.word)}" sözünü lüğətə əlavə et`}
                        disabled={missingBusy === m.word}
                        onClick={() => approveMissing(m)}
                      >
                        Əlavə et
                      </button>
                      <button
                        className="wact"
                        title="İstəyi sil"
                        disabled={missingBusy === m.word}
                        onClick={() => dismissMissing(m)}
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {view === 'lengths' && (
        <div className="admin__list admin__lenlist">
          <p className="admin__lenhint">
            Aktiv uzunluqları seçin. Oyunçular yalnız aktiv uzunluqları görüb oynaya bilər.
          </p>
          {ALL_LENGTHS.map((n) => {
            const on = lengthEnabled(n)
            const ans = ready ? getDefaultAnswers(n).length : 0
            return (
              <div className={`lrow${on ? ' lrow--on' : ''}`} key={n}>
                <span className="lrow__len">{n}</span>
                <div className="lrow__meta">
                  <b>{n} hərfli</b>
                  <span>{ans} cavab sözü</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  className={`toggle${on ? ' toggle--on' : ''}`}
                  disabled={lengthBusy === n}
                  onClick={() => toggleLength(n)}
                >
                  <span className="toggle__knob" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {view === 'schedule' && (
        <div className="admin__list schedule">
          <div className="schedule__hero">
            <div>
              <span className="schedule__eyebrow">Məzmun təqvimi</span>
              <h2>Bu günün və növbəti günlərin sözləri</h2>
              <p>Plan qurmaq məcburi deyil: sistem hər gün üçün sözü avtomatik seçir. İstədiyiniz günün sözünü “Dəyiş” düyməsi ilə əvəz edə bilərsiniz.</p>
            </div>
            <div className="schedule__metric"><b>{schedule.filter((row) => row.len === scheduleLen).length}</b><span>xüsusi seçim</span></div>
          </div>

          <form className="schedule__form" onSubmit={saveDailySchedule}>
            <label><span>Tarix</span><input type="date" min={aztDateKey()} value={scheduleDay} onChange={(e) => setScheduleDay(e.target.value)} /></label>
            <label><span>Uzunluq</span><select value={scheduleLen} onChange={(e) => { setScheduleLen(Number(e.target.value)); setScheduleWord('') }}>{ALL_LENGTHS.map((n) => <option key={n} value={n}>{n} hərf</option>)}</select></label>
            <label className="schedule__word"><span>Cavab sözü</span><input value={scheduleWord} onChange={(e) => setScheduleWord(e.target.value)} placeholder={`${scheduleLen} hərfli söz`} spellCheck={false} /></label>
            <button type="submit" disabled={!scheduleWord.trim() || scheduleWarnings.length > 0 || scheduleBusy}>{scheduleBusy ? '…' : 'Yadda saxla'}</button>
          </form>
          {scheduleWarnings.length > 0 && (
            <div className="schedule__warnings" role="alert">{scheduleWarnings.map((warning) => <span key={warning}>⚠ {warning}</span>)}</div>
          )}

          <div className="schedule__calendar">
            <div className="schedule__calendar-head"><h3>14 günlük görünüş · {scheduleLen} hərf</h3><span>“Avtomatik” sözlər üçün heç bir əməl tələb olunmur</span></div>
            {scheduleLoading ? <div className="admin__loading">Yüklənir…</div> : scheduleDays.map((entry) => (
              <div className={`schedule__row${entry.today ? ' is-today' : ''}`} key={`${entry.day}-${scheduleLen}`}>
                <time dateTime={entry.day}><b>{entry.today ? 'Bu gün' : entry.day.slice(8)}</b><span>{entry.day.slice(0, 7)}</span></time>
                <span className="schedule__len">{scheduleLen} hərf</span>
                <strong>{azUpper(entry.word)}</strong>
                <span className={`schedule__status${entry.scheduled ? ' is-custom' : ''}`}>{entry.scheduled ? '● Xüsusi' : '◇ Avtomatik'}</span>
                <div className="schedule__actions">
                  <button type="button" className="schedule__edit" onClick={() => { setScheduleDay(entry.day); setScheduleWord(azUpper(entry.word)) }}>Dəyiş</button>
                  {entry.scheduled && <button type="button" className="schedule__reset" onClick={() => clearDailySchedule({ day: entry.day, len: scheduleLen, word: entry.word })} disabled={scheduleBusy}>Sıfırla</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'analytics' && (
        <div className="admin__list ana">
          {analyticsLoading || !analytics ? (
            <div className="admin__loading">Yüklənir…</div>
          ) : (
            <>
              <div className="ana__topbar">
                <p className="ana__source">
                  {analytics.source === 'global'
                    ? '🌍 Qlobal məlumat (bütün oyunçular)'
                    : '📱 Yalnız bu cihaz (Supabase qoşulmayıb və ya events cədvəli boşdur)'}
                </p>
                <div className="ana__actions">
                  <button type="button" className="ana__action-btn" onClick={() => void refreshAnalytics()} disabled={analyticsLoading} aria-label="Analitikanı yenilə">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    Yenilə
                  </button>
                  <button type="button" className="ana__action-btn" onClick={exportAnalytics} aria-label="Analitikanı CSV kimi ixrac et">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 20h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    CSV ixrac
                  </button>
                  <button type="button" className="ana__action-btn" onClick={exportAdminBackup} aria-label="Tam admin backup-ı endir">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><path d="M5 4h12l2 2v14H5V4Zm3 0v6h8V4M8 20v-6h8v6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                    Tam backup
                  </button>
                  <button type="button" className="ana__info-btn" onClick={() => setAnalyticsInfoOpen(true)}><span aria-hidden="true">i</span> Metrikaları anla</button>
                </div>
              </div>

              <section className="ana__quick" aria-label="Sürətli idarəetmə">
                <button type="button" onClick={() => setView('requests')}><span>01</span><div><b>İstəkləri nəzərdən keçir</b><small>{missing.length} gözləyən söz</small></div><i>→</i></button>
                <button type="button" onClick={() => setView('schedule')}><span>02</span><div><b>Gündəlik sözləri yoxla</b><small>Bu gün + növbəti 13 gün</small></div><i>→</i></button>
                <button type="button" onClick={() => { setBrowseAll(true); setView('words') }}><span>03</span><div><b>Tam bazanı aç</b><small>{contentTotals.effective} oynanan söz</small></div><i>→</i></button>
              </section>

              <section className="ana__metric-section" aria-labelledby="dictionary-overview-title">
                <div className="ana__section-head">
                  <div><span>Məzmun sağlamlığı</span><h3 id="dictionary-overview-title">Lüğət icmalı</h3></div>
                  <p>Bütün söz uzunluqları üzrə hazırkı oynanan baza və yoxlama növbəsi.</p>
                </div>
                <div className="ana__tiles ana__tiles--overview">
                  <div className="astat astat--pool"><b>{contentTotals.effective}</b><span>Oynanan söz</span><small>Aktiv cavab hovuzu</small></div>
                  <div className="astat"><b>{contentTotals.answers}</b><span>Baza cavabları</span><small>Standart lüğətdən</small></div>
                  <div className="astat astat--add"><b>{contentTotals.extras}</b><span>Əlavə edilib</span><small>Admin tərəfindən</small></div>
                  <div className="astat astat--rej"><b>{contentTotals.rejected}</b><span>Rədd edilib</span><small>Cavabdan çıxarılıb</small></div>
                  <div className="astat astat--block"><b>{contentTotals.blocked}</b><span>Bloklu</span><small>Yazılması da bağlıdır</small></div>
                  <div className="astat"><b>{contentTotals.activeLengths}</b><span>Aktiv uzunluq</span><small>Hazırda oynanır</small></div>
                  <div className="astat"><b>{missing.length}</b><span>Gözləyən istək</span><small>Qərar tələb edir</small></div>
                </div>
              </section>

              <section className="ana__metric-section" aria-labelledby="player-health-title">
                <div className="ana__section-head">
                  <div><span>Məhsulun vəziyyəti</span><h3 id="player-health-title">Əsas oyunçu göstəriciləri</h3></div>
                  <p>Əvvəl bu altı göstəriciyə baxın; aşağıdakı detallarla səbəbi araşdırın.</p>
                </div>
                <div className="ana__tiles ana__tiles--primary">
                  <div className="astat"><b>{analytics.totalPlays}</b><span>Ümumi oyun</span><small>Oynanmış raundlar</small></div>
                  <div className="astat"><b>{analytics.distinctPlayers}</b><span>Fərqli oyunçu</span><small>Unikal cihazlar</small></div>
                  <div className="astat astat--pool"><b>{Math.round(analytics.winRate * 100)}%</b><span>Qazanma faizi</span><small>Çətinlik siqnalı</small></div>
                  <div className="astat"><b>{Math.round(analytics.funnel.completionRate * 100)}%</b><span>Tamamlama</span><small>Başlayanlardan</small></div>
                  <div className="astat astat--add"><b>{Math.round(analytics.retention * 100)}%</b><span>14 günlük dönüş</span><small>Yenidən gələnlər</small></div>
                  <div className="astat"><b>{analytics.avgSessionMin} dəq</b><span>Orta sessiya</span><small>Saytda keçirilən vaxt</small></div>
                </div>
                <div className="ana__details" aria-label="Əlavə oyunçu göstəriciləri">
                  <div><span>Bu gün</span><b>{analytics.days[analytics.days.length - 1]?.plays ?? 0} oyun</b><small>{analytics.days[analytics.days.length - 1]?.players ?? 0} oyunçu</small></div>
                  <div><span>Oyunçu dərinliyi</span><b>{analytics.distinctPlayers ? (analytics.totalPlays / analytics.distinctPlayers).toFixed(1) : '0'} oyun</b><small>hər oyunçuya</small></div>
                  <div><span>Başlama</span><b>{Math.round(analytics.funnel.startRate * 100)}%</b><small>açılışdan oyuna</small></div>
                  <div><span>Məğlubiyyət</span><b>{Math.round((1 - analytics.winRate) * 100)}%</b><small>tamamlanan oyunlarda</small></div>
                  <div><span>Son 7 gün</span><b>{analytics.days.slice(-7).reduce((sum, day) => sum + day.plays, 0)} oyun</b><small>cəmi aktivlik</small></div>
                  <div><span>Gündəlik auditoriya</span><b>{analytics.days.slice(-7).length ? Math.round(analytics.days.slice(-7).reduce((sum, day) => sum + day.players, 0) / analytics.days.slice(-7).length * 10) / 10 : 0}</b><small>orta oyunçu</small></div>
                </div>
              </section>

              <div className="ana__insights">
                <section className="ana__panel">
                  <div className="ana__panel-head"><div><span>Məhsul hunisi</span><h3>Açılışdan tamamlamaya</h3></div><b>{Math.round(analytics.funnel.completionRate * 100)}%</b></div>
                  <div className="ana__funnel">
                    <div><span>Açılış</span><i style={{ width: '100%' }} /><b>{analytics.funnel.opens}</b></div>
                    <div><span>Başladı</span><i style={{ width: `${Math.max(4, analytics.funnel.startRate * 100)}%` }} /><b>{analytics.funnel.started}</b></div>
                    <div><span>Tamamladı</span><i style={{ width: `${Math.max(4, analytics.funnel.startRate * analytics.funnel.completionRate * 100)}%` }} /><b>{analytics.funnel.completed}</b></div>
                  </div>
                </section>
                <section className="ana__panel">
                  <div className="ana__panel-head"><div><span>Rejim populyarlığı</span><h3>Oyun payı və qazanma</h3></div></div>
                  <div className="ana__modes">
                    {analytics.modes.length ? analytics.modes.map((item) => {
                      const maxMode = Math.max(1, ...analytics.modes.map((modeItem) => modeItem.plays))
                      const label = item.mode === 'daily' ? 'Gündəlik' : item.mode === 'blitz' ? 'Blitz' : item.mode === 'precision' ? 'Dəqiqlik' : item.mode === 'marathon' ? 'Marafon' : 'Limitsiz'
                      return <div key={item.mode}><span>{label}</span><i><em style={{ width: `${item.plays / maxMode * 100}%` }} /></i><b>{item.plays} · {Math.round(item.winRate * 100)}%</b></div>
                    }) : <p className="ana__empty">Hələ rejim məlumatı yoxdur</p>}
                  </div>
                </section>
              </div>

              <h3 className="ana__h">Günlük oyunlar (son 14 gün)</h3>
              <div className="ana__chart" role="img" aria-label="Günlük oyun sayı qrafiki">
                {(() => {
                  const max = Math.max(1, ...analytics.days.map((d) => d.plays))
                  return analytics.days.map((d) => (
                    <div className="ana__bar-wrap" key={d.d} title={`${d.d}: ${d.plays} oyun, ${d.players} oyunçu`}>
                      <span className="ana__bar-n">{d.plays || ''}</span>
                      <div className="ana__bar" style={{ height: `${Math.max(3, (d.plays / max) * 100)}%` }} />
                      <span className="ana__bar-d">{d.d.slice(8)}</span>
                    </div>
                  ))
                })()}
              </div>

              <div className="ana__cols">
                <div>
                  <h3 className="ana__h">🔥 Ən çətin sözlər</h3>
                  {analytics.hardest.length === 0 ? (
                    <p className="ana__empty">Hələ kifayət qədər oyun yoxdur</p>
                  ) : (
                    <table className="ana__table"><tbody>
                      {analytics.hardest.map((w) => (
                        <tr key={w.word}>
                          <td className="ana__w">{azUpper(w.word)}</td>
                          <td>{Math.round(w.winRate * 100)}%</td>
                          <td>{Number(w.avgTries).toFixed(1)} cəhd</td>
                          <td className="ana__n">{w.plays}×</td>
                        </tr>
                      ))}
                    </tbody></table>
                  )}
                </div>
                <div>
                  <h3 className="ana__h">🌿 Ən asan sözlər</h3>
                  {analytics.easiest.length === 0 ? (
                    <p className="ana__empty">Hələ kifayət qədər oyun yoxdur</p>
                  ) : (
                    <table className="ana__table"><tbody>
                      {analytics.easiest.map((w) => (
                        <tr key={w.word}>
                          <td className="ana__w">{azUpper(w.word)}</td>
                          <td>{Math.round(w.winRate * 100)}%</td>
                          <td>{Number(w.avgTries).toFixed(1)} cəhd</td>
                          <td className="ana__n">{w.plays}×</td>
                        </tr>
                      ))}
                    </tbody></table>
                  )}
                </div>
                <div>
                  <h3 className="ana__h">🎯 Ən çox oynanan</h3>
                  {analytics.mostPlayed.length === 0 ? (
                    <p className="ana__empty">Hələ oyun yoxdur</p>
                  ) : (
                    <table className="ana__table"><tbody>
                      {analytics.mostPlayed.map((w) => (
                        <tr key={w.word}>
                          <td className="ana__w">{azUpper(w.word)}</td>
                          <td>{Math.round(w.winRate * 100)}%</td>
                          <td>{Number(w.avgTries).toFixed(1)} cəhd</td>
                          <td className="ana__n">{w.plays}×</td>
                        </tr>
                      ))}
                    </tbody></table>
                  )}
                </div>
                <div>
                  <h3 className="ana__h">🧱 Ən çox uğursuzluq</h3>
                  {analytics.failedWords.length === 0 ? (
                    <p className="ana__empty">Hələ uğursuz oyun yoxdur</p>
                  ) : (
                    <table className="ana__table"><tbody>
                      {analytics.failedWords.map((word) => (
                        <tr key={word.word}>
                          <td className="ana__w">{azUpper(word.word)}</td>
                          <td>{word.failures} uğursuz</td>
                          <td className="ana__n">{word.plays}×</td>
                        </tr>
                      ))}
                    </tbody></table>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {analyticsInfoOpen && (
        <div className="analytics-info" role="dialog" aria-modal="true" aria-labelledby="analytics-info-title">
          <div className="analytics-info__card">
            <div className="analytics-info__head">
              <div><span>Analitika bələdçisi</span><h2 id="analytics-info-title">Rəqəmlər nə deməkdir?</h2></div>
              <button type="button" onClick={() => setAnalyticsInfoOpen(false)} aria-label="Bağla">×</button>
            </div>
            <p className="analytics-info__lead">Hər metrik üçün hesablanma qaydası və verə biləcəyiniz məhsul qərarı.</p>
            <div className="analytics-info__grid">
              <article><b>Qazanma faizi</b><code>qələbələr ÷ tamamlanan oyunlar</code><p>Aşağı düşürsə, lüğəti və söz çətinliyini yoxlayın.</p></article>
              <article><b>Geri dönmə (14 gün)</b><code>2+ fərqli gündə oynayanlar ÷ oyunçular</code><p>İnsanların ertəsi gün qayıdıb-qayıtmadığını göstərir.</p></article>
              <article><b>Orta sessiya</b><code>5 dəqiqədən uzun boşluqlar çıxılır</code><p>Aktiv oyun vaxtını göstərir; səhifənin açıq qalması nəticəni şişirtmir.</p></article>
              <article><b>Məhsul hunisi</b><code>açılış → ilk hərf → oyun sonu</code><p>Ən böyük itkinin harada olduğunu tapın: başlama, yoxsa tamamlama.</p></article>
              <article><b>Rejim populyarlığı</b><code>rejim oyunları ÷ bütün oyunlar</code><p>Gündəlik, Limitsiz və Blitz üçün məhsul prioritetini seçməyə kömək edir.</p></article>
              <article><b>Söz çətinliyi</b><code>qazanma faizi + orta cəhd</code><p>Aşağı qazanma və yüksək cəhd sözü daha çətin edir.</p></article>
              <article><b>Uğursuz sözlər</b><code>məğlubiyyət sayı üzrə sıralama</code><p>Səhv, nadir və ya ədalətsiz sözləri moderasiya etmək üçün istifadə edin.</p></article>
              <article><b>Fərqli oyunçu</b><code>anonim cihaz identifikatorları</code><p>Hesab tələb etmədən təxmini auditoriya ölçüsünü verir.</p></article>
            </div>
            <button type="button" className="analytics-info__done" onClick={() => setAnalyticsInfoOpen(false)}>Başa düşdüm</button>
          </div>
        </div>
      )}

      {csvPreview && (
        <div className="import-preview" role="dialog" aria-modal="true" aria-label="CSV import önizləməsi">
          <div className="import-preview__card">
            <div className="import-preview__head">
              <div><span>İmport önizləməsi</span><h2>{csvPreview.file.name}</h2></div>
              <button type="button" onClick={() => setCsvPreview(null)} aria-label="Bağla">×</button>
            </div>
            <div className="import-preview__metrics">
              <div><b>{csvPreview.total}</b><span>Sətir</span></div>
              <div className="is-ok"><b>{csvPreview.valid}</b><span>Düzgün</span></div>
              <div className="is-change"><b>{csvPreview.changes}</b><span>Dəyişiklik</span></div>
              <div className={csvPreview.errors.length ? 'is-error' : ''}><b>{csvPreview.errors.length}</b><span>Xəta</span></div>
            </div>
            {csvPreview.duplicates.length > 0 && <div className="import-preview__notice">⚠ {csvPreview.duplicates.length} təkrar söz: {csvPreview.duplicates.slice(0, 5).join(', ')}</div>}
            {csvPreview.errors.length > 0 && <div className="import-preview__errors">{csvPreview.errors.slice(0, 6).map((error) => <span key={error}>{error}</span>)}</div>}
            <div className="import-preview__table">
              <div><b>Söz</b><b>Status</b><b>Nəticə</b></div>
              {csvPreview.sample.map((row, index) => <div key={`${row.word}-${index}`}><span>{row.word}</span><span>{row.status}</span><span>{row.result}</span></div>)}
            </div>
            <div className="import-preview__actions">
              <button type="button" className="admin__link" onClick={() => setCsvPreview(null)}>Ləğv et</button>
              <button
                type="button"
                className="admin__add-btn"
                disabled={csvBusy || csvPreview.changes === 0 || csvPreview.errors.length > 0 || csvPreview.duplicates.length > 0}
                onClick={() => {
                  const file = csvPreview.file
                  setCsvPreview(null)
                  void importWordsCsv(file)
                }}
              >
                {csvBusy ? 'Tətbiq olunur…' : `${csvPreview.changes} dəyişikliyi tətbiq et`}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="admin__toast">{toast}</div>}
    </div>
  )
}
