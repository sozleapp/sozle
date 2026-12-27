import { useMemo } from 'react'
import { Modal } from './Modal'
import { dateForDay } from '../lib/daily'
import type { DailyHistory } from '../lib/storage'
import { useT, useLang, monthNames } from '../lib/i18n'

interface Props {
  open: boolean
  onClose: () => void
  history: DailyHistory
  currentDay: number
}

/**
 * The last 30 daily results as a compact 6-column grid (5 rows) — always fits
 * the modal without scrolling. Each cell shows the day-of-month; a new-month
 * day 20 and day 1 cells show the full month name above the number, giving
 * context on both sides of a month boundary without adding another row.
 */
const DAYS = 30

export function CalendarModal({ open, onClose, history, currentDay }: Props) {
  const t = useT()
  const lang = useLang()
  const { cells, monthLabel, wins, played } = useMemo(() => {
    const MONTHS = monthNames(lang)
    const list: {
      day: number
      date: number
      month: number
      result?: 'won' | 'lost'
      isToday: boolean
    }[] = []
    for (let i = DAYS - 1; i >= 0; i--) {
      const day = currentDay - i
      const d = dateForDay(day)
      list.push({
        day,
        date: d.date,
        month: d.month,
        result: history[day],
        isToday: day === currentDay,
      })
    }
    const firstMonth = list[0]?.month ?? 0
    const lastMonth = list[list.length - 1]?.month ?? firstMonth
    const label =
      firstMonth === lastMonth ? MONTHS[lastMonth] : `${MONTHS[firstMonth]} – ${MONTHS[lastMonth]}`
    const w = list.filter((c) => c.result === 'won').length
    const p = list.filter((c) => c.result).length
    return { cells: list, monthLabel: label, wins: w, played: p }
  }, [history, currentDay, lang])

  return (
    <Modal open={open} onClose={onClose} title={t('cal.title')} className="modal--calendar">
      <div className="cal2__head">
        <span className="cal2__month">{monthLabel}</span>
        <span className="cal2__summary">
          {played ? t('cal.streak', { n: wins, total: played }) : t('cal.empty')}
        </span>
      </div>
      <div className="cal2__grid cal2__grid--30">
        {cells.map((c) => {
          const showMonth = c.date === 20 || c.date === 1
          const cls =
            c.result === 'won'
              ? 'cal2__cell--won'
              : c.result === 'lost'
                ? 'cal2__cell--lost'
                : 'cal2__cell--none'
          return (
            <span
              key={c.day}
              className={`cal2__cell ${cls}${c.isToday ? ' cal2__cell--today' : ''}${showMonth ? ' cal2__cell--labelled' : ''}`}
              title={monthNames(lang)[c.month]}
            >
              {showMonth && <b className="cal2__mo">{monthNames(lang)[c.month]}</b>}
              {c.date}
            </span>
          )
        })}
      </div>
      <div className="cal2__legend">
        <span><i className="cal2__sw cal2__sw--won" /> {t('cal.won')}</span>
        <span><i className="cal2__sw cal2__sw--lost" /> {t('cal.lost')}</span>
        <span><i className="cal2__sw cal2__sw--none" /> {t('cal.notPlayed')}</span>
      </div>
    </Modal>
  )
}
