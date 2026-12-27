import { useEffect, useRef, useState } from 'react'
import { Modal } from './Modal'
import { avgAttempts, avgSolveMs, type Stats } from '../lib/storage'
import type { GameStatus, Mode } from '../hooks/useGame'
import { azUpper } from '../lib/az'
import { formatDuration, formatScore, type ScoreBreakdown } from '../lib/score'
import { useT } from '../lib/i18n'
import { ImageShareIcon, VideoShareIcon } from './ShareIcons'

interface StatsModalProps {
  open: boolean
  onClose: () => void
  stats: Stats
  status: GameStatus
  mode: Mode
  modes: Mode[]
  onModeChange: (mode: Mode) => void
  answer: string
  lastAttempt: number
  result: { score: ScoreBreakdown; elapsedMs: number } | null
  countdown: string
  onShare: () => void
  onShareImage: () => void
  onReplay: () => void
  onNewGame: () => void
  shareLabel: string
  length: number
  lengths: number[]
  onLengthChange: (n: number) => void
}

/** Ease a number from 0 → target over ~750ms whenever `target` changes. */
function useCountUp(target: number, active: boolean): number {
  const [value, setValue] = useState(active ? 0 : target)
  const raf = useRef(0)
  useEffect(() => {
    if (!active) {
      setValue(target)
      return
    }
    const start = performance.now()
    const dur = 750
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(Math.round(target * eased))
      if (t < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [target, active])
  return value
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="stat">
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
    </div>
  )
}

function ScoreCard({
  result,
  bestScore,
  open,
}: {
  result: { score: ScoreBreakdown; elapsedMs: number }
  bestScore: number
  open: boolean
}) {
  const t = useT()
  const total = useCountUp(result.score.total, open)
  const isBest = result.score.total >= bestScore && result.score.total > 0
  return (
    <div className="scorecard">
      <div className="scorecard__total">
        <span className="scorecard__num">{formatScore(total)}</span>
        <span className="scorecard__unit">{t('blitz.points')}</span>
      </div>
      {isBest && <div className="scorecard__badge">🏆 {t('stats.newRecord')}</div>}
      <div className="scorecard__chips">
        <span className="chip">
          {t('stats.pointsGuess')} <b>+{result.score.guess}</b>
        </span>
        <span className="chip">
          {t('stats.pointsTime')} <b>+{result.score.time}</b>
        </span>
        {result.score.length > 0 && (
          <span className="chip">
            {t('stats.pointsLength')} <b>+{result.score.length}</b>
          </span>
        )}
      </div>
      <div className="scorecard__meta">
        <span>⏱ {formatDuration(result.elapsedMs)}</span>
        <span>🏅 {t('stats.bestScore')}: {formatScore(bestScore)}</span>
      </div>
    </div>
  )
}

export function StatsModal({
  open,
  onClose,
  stats,
  status,
  mode,
  modes,
  onModeChange,
  answer,
  lastAttempt,
  result,
  countdown,
  onShare,
  onShareImage,
  onReplay,
  onNewGame,
  shareLabel,
  length,
  lengths,
  onLengthChange,
}: StatsModalProps) {
  const t = useT()
  const winPct = stats.played ? Math.round((stats.wins / stats.played) * 100) : 0
  const visibleAttempts = mode === 'precision' ? 3 : mode === 'marathon' ? 8 : 6
  const visibleDistribution = stats.distribution.slice(0, visibleAttempts)
  const maxDist = Math.max(1, ...visibleDistribution)
  const finished = status !== 'playing'
  const avgMs = avgSolveMs(stats)
  const avgTries = avgAttempts(stats)
  const nextStreak = [3, 7, 14, 30, 50, 100].find((target) => target > stats.currentStreak) ?? 100
  const nextGames = [5, 10, 25, 50, 100, 250, 500].find((target) => target > stats.played) ?? 500
  const modeLabels: Record<Mode, string> = {
    daily: t('mode.daily'),
    unlimited: t('mode.unlimited'),
    blitz: t('mode.blitz'),
    precision: t('mode.precision'),
    marathon: t('mode.marathon'),
  }

  return (
    <Modal open={open} onClose={onClose} title={t('stats.title')} className="modal--stats">
      {result && <ScoreCard result={result} bestScore={stats.bestScore} open={open} />}

      <div className="stats-modes" role="tablist" aria-label={t('a11y.mode')}>
        {modes.map((item) => (
          <button
            type="button"
            role="tab"
            key={item}
            className={`stats-mode${item === mode ? ' is-active' : ''}`}
            aria-selected={item === mode}
            onClick={() => onModeChange(item)}
            title={modeLabels[item]}
          >
            {(item === 'precision' || item === 'marathon') && (
              <span className="mode-tab__icon" aria-hidden="true">{item === 'precision' ? '🎯' : '♾'}</span>
            )}
            <span className="mode-tab__label">{modeLabels[item]}</span>
          </button>
        ))}
      </div>

      {/* per-length chips: switch which length's stats you're viewing */}
      <div className="stats-lens" role="group" aria-label={t('a11y.length')}>
        {lengths.map((n) => (
          <button
            key={n}
            className={`stats-len${n === length ? ' is-active' : ''}`}
            onClick={() => onLengthChange(n)}
            aria-pressed={n === length}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="stats-grid">
        <Stat value={stats.played} label={t('stats.played')} />
        <Stat value={<span className="stat--win">{winPct}%</span>} label={t('stats.winPct')} />
        <Stat value={stats.currentStreak} label={t('stats.streak')} />
        <Stat value={stats.maxStreak} label={t('stats.maxStreak')} />
      </div>

      <section className="stats-goals" aria-label={t('stats.goals')}>
        <div className="stats-goal">
          <div><span>🔥</span><p><b>{t('stats.streakGoal')}</b><small>{stats.currentStreak}/{nextStreak}</small></p></div>
          <i><em style={{ width: `${Math.min(100, stats.currentStreak / nextStreak * 100)}%` }} /></i>
        </div>
        <div className="stats-goal">
          <div><span>🎯</span><p><b>{t('stats.gamesGoal')}</b><small>{stats.played}/{nextGames}</small></p></div>
          <i><em style={{ width: `${Math.min(100, stats.played / nextGames * 100)}%` }} /></i>
        </div>
      </section>

      <h3 className="stats-subtitle">{t('stats.distribution')}</h3>
      <div className="dist">
        {visibleDistribution.map((count, i) => {
          const isLast = (status === 'won' && lastAttempt === i + 1) || (count === maxDist && count > 0)
          const width = `${Math.max(8, (count / maxDist) * 100)}%`
          return (
            <div className="dist__row" key={i}>
              <span className="dist__idx">{i + 1}</span>
              <div className="dist__bar-track">
                <div
                  className={`dist__bar${isLast ? ' dist__bar--active' : ''}`}
                  style={{ width: count ? width : '0' }}
                >
                  <span className="dist__count">{count}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="stats-records">
        <div className="stats-rec">
          <span className="stats-rec__l">{t('stats.fastest')}</span>
          <span className="stats-rec__v">{stats.bestTimeMs ? formatDuration(stats.bestTimeMs) : '—'}</span>
        </div>
        <div className="stats-rec">
          <span className="stats-rec__l">{t('stats.slowest')}</span>
          <span className="stats-rec__v">{stats.worstTimeMs ? formatDuration(stats.worstTimeMs) : '—'}</span>
        </div>
        <div className="stats-rec">
          <span className="stats-rec__l">{t('stats.avgTime')}</span>
          <span className="stats-rec__v">{avgMs ? formatDuration(avgMs) : '—'}</span>
        </div>
        <div className="stats-rec">
          <span className="stats-rec__l">{t('stats.avgTries')}</span>
          <span className="stats-rec__v">{avgTries ? avgTries.toFixed(2) : '—'}</span>
        </div>
        <div className="stats-rec">
          <span className="stats-rec__l">{t('stats.bestScore')}</span>
          <span className="stats-rec__v">{formatScore(stats.bestScore)}</span>
        </div>
        {mode === 'daily' && (
          <div className="stats-rec">
            <span className="stats-rec__l">{t('stats.nextDaily')}</span>
            <span className="stats-rec__v">{countdown}</span>
          </div>
        )}
      </div>

      {finished && (
        <div className="stats-footer">
          {status === 'lost' && (
            <p className="stats-answer">
              {t('stats.answer')}: <strong>{azUpper(answer)}</strong>
            </p>
          )}
          {mode === 'daily' ? (
            <div className="stats-actions">
              <div className="countdown">
                <span className="countdown__label">{t('stats.nextWord')}</span>
                <span className="countdown__time">{countdown}</span>
              </div>
              <div className="stats-share">
                <button className="btn btn--primary" onClick={onShare}>
                  {shareLabel}
                </button>
                <button className="btn btn--icon" onClick={onShareImage} aria-label={t('share.image')} title={t('share.image')}>
                  <ImageShareIcon />
                </button>
                <button className="btn btn--icon" onClick={onReplay} aria-label={t('replay.title')} title={t('replay.title')}><VideoShareIcon /></button>
              </div>
            </div>
          ) : (
            <div className="stats-actions stats-actions--center">
              <button className="btn btn--primary" onClick={onNewGame}>
                {t('footer.newGame')}
              </button>
              <button className="btn" onClick={onShare}>
                {shareLabel}
              </button>
              <button className="btn btn--icon" onClick={onShareImage} aria-label={t('share.image')} title={t('share.image')}>
                <ImageShareIcon />
              </button>
              <button className="btn btn--icon" onClick={onReplay} aria-label={t('replay.title')} title={t('replay.title')}><VideoShareIcon /></button>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
