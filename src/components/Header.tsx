import { memo, useEffect, useRef, useState } from 'react'
import type { Mode } from '../hooks/useGame'
import { useT } from '../lib/i18n'
import { LogoMark } from './LogoMark'

interface HeaderProps {
  mode: Mode
  onModeChange: (m: Mode) => void
  length: number
  lengths: number[]
  /** First-ever visit: the admin's enabled set is still loading. */
  lengthsLoading?: boolean
  /** Current win streak for the selected length (chip appears from 2). */
  streak?: number
  onLengthChange: (n: number) => void
  onOpenKofeal: () => void
  onOpenStats: () => void
  onOpenLeaderboard: () => void
  onOpenCalendar: () => void
  onOpenSettings: () => void
  onOpenHelp: () => void
}

function IconButton({
  onClick,
  label,
  className,
  children,
}: {
  onClick: () => void
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={`icon-btn${className ? ' ' + className : ''}`}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}

function HeaderComponent({
  mode,
  onModeChange,
  length,
  lengths,
  lengthsLoading,
  streak,
  onLengthChange,
  onOpenKofeal,
  onOpenStats,
  onOpenLeaderboard,
  onOpenCalendar,
  onOpenSettings,
  onOpenHelp,
}: HeaderProps) {
  const t = useT()
  const [lengthOpen, setLengthOpen] = useState(false)
  const [modesOpen, setModesOpen] = useState(false)
  const lengthMenuRef = useRef<HTMLDivElement>(null)
  const modesMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!lengthOpen && !modesOpen) return
    const closeOutside = (event: PointerEvent) => {
      if (!lengthMenuRef.current?.contains(event.target as Node)) setLengthOpen(false)
      if (!modesMenuRef.current?.contains(event.target as Node)) setModesOpen(false)
    }
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLengthOpen(false)
        setModesOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [lengthOpen, modesOpen])
  return (
    <header className="header">
      <div className={`header__bar${(streak ?? 0) >= 2 ? ' header__bar--with-streak' : ''}`}>
        <div className="brand">
          <a className="brand__home" href="/" aria-label="Sözlə ana səhifəsi">
            <span className="brand__mark"><LogoMark /></span>
            <span className="brand__name">Sözlə</span>
          </a>
          {(streak ?? 0) >= 2 && (
            <span className="streak-chip" title={t('streak.title')}>
              <span className="streak-chip__flame" aria-hidden="true"><StreakFlameIcon /></span>
              <span className="streak-chip__value">{streak}</span>
            </span>
          )}
        </div>
        <div className="header__actions">
          <IconButton onClick={onOpenKofeal} label="Kofe.al — Layihəni dəstəklə" className="icon-btn--kofeal">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M18 8h1a4 4 0 0 1 0 8h-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M6 1v3M10 1v3M14 1v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </IconButton>
          <IconButton onClick={onOpenStats} label={t('a11y.stats')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path d="M5 21V10M12 21V4M19 21v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </IconButton>
          <IconButton onClick={onOpenLeaderboard} label={t('a11y.leaderboard')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <path
                d="M8 21h8m-4-4v4m-5-16h10v3a5 5 0 0 1-10 0V5Zm10 0h3v2a3 3 0 0 1-3 3m-10-5H4v2a3 3 0 0 0 3 3"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </IconButton>
          <IconButton onClick={onOpenCalendar} label={t('a11y.calendar')} className="icon-btn--cal">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <rect x="3" y="4.5" width="18" height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <path d="M3 9h18M8 3v3M16 3v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6.5" y="12" width="3" height="3" rx="0.6" fill="currentColor" />
            </svg>
          </IconButton>
          <IconButton onClick={onOpenSettings} label={t('a11y.settings')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
              <path
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </IconButton>
          <IconButton onClick={onOpenHelp} label={t('a11y.help')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path
                d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .8-1 1.7"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="12" cy="16.5" r="1" fill="currentColor" />
            </svg>
          </IconButton>
        </div>
      </div>

      <div className="header__controls">
        <div className={`mode-menu${modesOpen ? ' is-open' : ''}`} ref={modesMenuRef}>
        <div className="segment" role="tablist" aria-label={t('a11y.mode')}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'daily'}
            className={`segment__btn${mode === 'daily' ? ' segment__btn--active' : ''}`}
            onClick={() => { onModeChange('daily'); setModesOpen(false) }}
          >
            {t('mode.daily')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'unlimited'}
            className={`segment__btn${mode === 'unlimited' ? ' segment__btn--active' : ''}`}
            onClick={() => { onModeChange('unlimited'); setModesOpen(false) }}
          >
            {t('mode.unlimited')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'blitz'}
            className={`segment__btn segment__btn--blitz${mode === 'blitz' ? ' segment__btn--active' : ''}`}
            onClick={() => { onModeChange('blitz'); setModesOpen(false) }}
          >
            {t('mode.blitz')}
          </button>
          <button
            type="button"
            className={`segment__btn segment__btn--more${mode === 'precision' || mode === 'marathon' ? ' segment__btn--active' : ''}`}
            aria-label={t('mode.more')}
            aria-haspopup="menu"
            aria-expanded={modesOpen}
            onClick={() => {
              setLengthOpen(false)
              setModesOpen((open) => !open)
            }}
          >
            {mode === 'precision' ? '🎯' : mode === 'marathon' ? '♾' : '+'}
          </button>
        </div>
        {modesOpen && (
          <div className="mode-menu__popover" role="menu" aria-label={t('mode.more')}>
            <div className="mode-menu__head"><span>{t('mode.more')}</span><b>2 {t('mode.new')}</b></div>
            <button type="button" role="menuitem" className={mode === 'precision' ? 'is-selected' : ''} onClick={() => { onModeChange('precision'); setModesOpen(false) }}>
              <span className="mode-menu__icon">🎯</span><span><b>{t('mode.precision')}</b><small>{t('mode.precisionDesc')}</small></span><i>3</i>
            </button>
            <button type="button" role="menuitem" className={mode === 'marathon' ? 'is-selected' : ''} onClick={() => { onModeChange('marathon'); setModesOpen(false) }}>
              <span className="mode-menu__icon">♾</span><span><b>{t('mode.marathon')}</b><small>{t('mode.marathonDesc')}</small></span><i>8</i>
            </button>
          </div>
        )}
        </div>

        <div className={`length-menu${lengthOpen ? ' is-open' : ''}`} ref={lengthMenuRef}>
          {lengthsLoading ? (
            // First-ever visit: show neutral shimmer dots until the enabled
            // set is known, so nothing "readjusts" once it arrives.
            <div className="length-picker length-picker--loading" aria-hidden="true">
              {Array.from({ length: 3 }, (_, i) => (
                <span key={i} className="length-picker__ghost" />
              ))}
            </div>
          ) : (
            <>
              <button
                type="button"
                className="length-picker"
                aria-label={t('a11y.length')}
                aria-haspopup="listbox"
                aria-expanded={lengthOpen}
                onClick={() => {
                  setModesOpen(false)
                  setLengthOpen((open) => !open)
                }}
              >
                <span className="length-picker__icon" aria-hidden="true">Aa</span>
                <span className="length-picker__value">{length} {t('length.suffix')}</span>
                <svg className="length-picker__chevron" viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true">
                  <path d="m5.5 7.5 4.5 4.5 4.5-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {lengthOpen && (
                <div className="length-menu__popover" role="listbox" aria-label={t('a11y.length')}>
                  <div className="length-menu__head"><span>{t('length.choose')}</span><b>{length} {t('length.suffix')}</b></div>
                  <div className="length-menu__grid">
                    {lengths.map((n) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={n === length}
                        className={`length-menu__option${n === length ? ' is-selected' : ''}`}
                        key={n}
                        onClick={() => {
                          onLengthChange(n)
                          setLengthOpen(false)
                        }}
                      >
                        <span>{n}</span><small>{t('length.suffix')}</small>
                        {n === length && <i aria-hidden="true">✓</i>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  )
}

function StreakFlameIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 22c4.97 0 9-4.03 9-9 0-4.1-2.5-7.75-6-9.5.5 3-1 5-3 6.5 0-2.5-1.5-4.5-3-6-1 3.5-6 6-6 11 0 4.42 3.58 8 8 8Z"
        fill="currentColor"
      />
    </svg>
  )
}

export const Header = memo(HeaderComponent)
