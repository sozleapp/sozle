import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import {
  fetchLeaderboard,
  isGlobalLeaderboard,
  type LeaderboardStats,
  type LbMode,
} from '../lib/leaderboard'
import { formatDuration, formatScore } from '../lib/score'
import { useT } from '../lib/i18n'

interface Props {
  open: boolean
  onClose: () => void
  length: number
  mode: LbMode
  lengths: number[]
}

export function LeaderboardModal({ open, onClose, length, mode, lengths }: Props) {
  const [len, setLen] = useState(length)
  const [m, setM] = useState<LbMode>(mode)
  const [stats, setStats] = useState<LeaderboardStats | null>(null)
  const [loading, setLoading] = useState(false)
  const global = isGlobalLeaderboard()
  const t = useT()
  const modes: Array<{ id: LbMode; label: string; icon?: string }> = [
    { id: 'daily', label: t('mode.daily') },
    { id: 'unlimited', label: t('mode.unlimited') },
    { id: 'blitz', label: t('mode.blitz') },
    { id: 'precision', label: t('mode.precision'), icon: '🎯' },
    { id: 'marathon', label: t('mode.marathon'), icon: '♾' },
  ]

  // Follow the game's current selection each time the modal opens.
  useEffect(() => {
    if (open) {
      setLen(length)
      setM(mode)
    }
  }, [open, length, mode])

  useEffect(() => {
    if (!open) return
    let alive = true
    setLoading(true)
    fetchLeaderboard(len, m)
      .then((s) => alive && setStats(s))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [open, len, m])

  const cell = (v: string | null | undefined) => (v == null ? '—' : v)

  return (
    <Modal open={open} onClose={onClose} title={t('lb.title')} className="modal--leaderboard">
      <div className="lb__tabs" role="tablist" aria-label={t('a11y.mode')}>
        {modes.map((item) => (
          <button
            type="button"
            role="tab"
            key={item.id}
            className={`lb__tab${m === item.id ? ' is-active' : ''}`}
            aria-selected={m === item.id}
            title={item.label}
            onClick={() => setM(item.id)}
          >
            {item.icon && <span className="mode-tab__icon" aria-hidden="true">{item.icon}</span>}
            <span className="mode-tab__label">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="lb__lengths">
        {lengths.map((n) => (
          <button
            key={n}
            className={`lb__len${n === len ? ' is-active' : ''}`}
            onClick={() => setLen(n)}
          >
            {n}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="lb__loading">{t('lb.loading')}</div>
      ) : (
        <div className="lb__grid">
          <div className="lb__card lb__card--time">
            <span className="lb__label">{m === 'blitz' ? t('lb.mostWords') : t('lb.bestTime')}</span>
            <span className="lb__value">
              {m === 'blitz'
                ? (stats?.avgAttempts != null ? String(Math.round(Number(stats.avgAttempts) * 100) / 100) : '—')
                : stats?.bestTimeMs != null
                  ? formatDuration(stats.bestTimeMs)
                  : '—'}
            </span>
          </div>
          <div className="lb__card lb__card--score">
            <span className="lb__label">{t('lb.bestScore')}</span>
            <span className="lb__value">
              {stats?.bestScore != null ? formatScore(stats.bestScore) : '—'}
            </span>
          </div>
          <div className="lb__card">
            <span className="lb__label">{t('lb.avgTime')}</span>
            <span className="lb__value">
              {stats?.avgTimeMs != null ? formatDuration(stats.avgTimeMs) : '—'}
            </span>
          </div>
          <div className="lb__card">
            <span className="lb__label">{m === 'blitz' ? t('lb.avgWords') : t('lb.avgTries')}</span>
            <span className="lb__value">{cell(stats?.avgAttempts != null ? Number(stats.avgAttempts).toFixed(2) : null)}</span>
          </div>
        </div>
      )}

      <p className="lb__foot">
        {global ? t('lb.global', { n: stats?.plays ?? 0 }) : t('lb.local', { n: stats?.plays ?? 0 })}
      </p>
    </Modal>
  )
}
