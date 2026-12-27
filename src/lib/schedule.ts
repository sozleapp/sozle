import { supabaseConfigured, supabaseHeaders, supabaseRpc, supabaseUrl } from './overrides'

export interface ScheduledWord {
  day: string
  len: number
  word: string
}

const LS_KEY = 'sozle:daily-schedule:v1'

function readLocal(): ScheduledWord[] {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]') as ScheduledWord[] }
  catch { return [] }
}

function writeLocal(rows: ScheduledWord[]): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(rows)) } catch { /* ignore */ }
}

export function scheduledWordFor(day: string, len: number): string | undefined {
  return readLocal().find((row) => row.day === day && row.len === len)?.word
}

export async function fetchSchedule(): Promise<ScheduledWord[]> {
  if (!supabaseConfigured()) return readLocal().sort((a, b) => a.day.localeCompare(b.day) || a.len - b.len)
  const response = await fetch(`${supabaseUrl}/rest/v1/daily_schedule?select=day,len,word&order=day.asc,len.asc&limit=500`, {
    headers: supabaseHeaders(),
  })
  if (!response.ok) throw new Error('daily schedule fetch failed')
  const rows = await response.json() as ScheduledWord[]
  writeLocal(rows)
  return rows
}

export async function warmSchedule(): Promise<void> {
  if (!supabaseConfigured()) return
  try { await fetchSchedule() } catch { /* cached/fallback schedule remains usable */ }
}

export async function saveScheduledWord(entry: ScheduledWord, secret: string): Promise<void> {
  if (!supabaseConfigured()) {
    const rows = readLocal().filter((row) => !(row.day === entry.day && row.len === entry.len))
    rows.push(entry)
    writeLocal(rows)
    return
  }
  await supabaseRpc<void>('set_daily_word', {
    p_day: entry.day,
    p_len: entry.len,
    p_word: entry.word,
    p_secret: secret,
  })
  await fetchSchedule()
}

export async function removeScheduledWord(day: string, len: number, secret: string): Promise<void> {
  if (!supabaseConfigured()) {
    writeLocal(readLocal().filter((row) => !(row.day === day && row.len === len)))
    return
  }
  await supabaseRpc<void>('clear_daily_word', { p_day: day, p_len: len, p_secret: secret })
  await fetchSchedule()
}
