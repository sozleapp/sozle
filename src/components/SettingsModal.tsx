import { useEffect, useState } from 'react'
import { Modal } from './Modal'
import type { Settings } from '../lib/storage'
import { useT } from '../lib/i18n'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  gameInProgress: boolean
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function Toggle({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`toggle${checked ? ' toggle--on' : ''}`}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
    >
      <span className="toggle__knob" />
    </button>
  )
}

function Row({
  title,
  desc,
  children,
}: {
  title: string
  desc?: string
  children: React.ReactNode
}) {
  return (
    <div className="settings-row">
      <div className="settings-row__text">
        <div className="settings-row__title">{title}</div>
        {desc && <div className="settings-row__desc">{desc}</div>}
      </div>
      <div className="settings-row__control">{children}</div>
    </div>
  )
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  gameInProgress,
}: SettingsModalProps) {
  const t = useT()
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() =>
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  )
  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const finish = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', capture)
    window.addEventListener('appinstalled', finish)
    return () => {
      window.removeEventListener('beforeinstallprompt', capture)
      window.removeEventListener('appinstalled', finish)
    }
  }, [])

  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setInstallPrompt(null)
  }
  const themes: { id: 'dark' | 'light'; label: string }[] = [
    { id: 'dark', label: t('settings.theme.dark') },
    { id: 'light', label: t('settings.theme.light') },
  ]
  const langs: { id: 'az' | 'en'; label: string }[] = [
    { id: 'az', label: 'Azərbaycan' },
    { id: 'en', label: 'English' },
  ]
  return (
    <Modal open={open} onClose={onClose} title={t('settings.title')}>
      <div className="settings">
        <div className="settings-row settings-row--stack">
          <div className="settings-row__text">
            <div className="settings-row__title">{t('settings.appearance')}</div>
            <div className="settings-row__desc">{t('settings.appearanceDesc')}</div>
          </div>
          <div className="theme-picker" role="group" aria-label={t('settings.appearance')}>
            {themes.map((th) => (
              <button
                key={th.id}
                className={`theme-swatch theme-swatch--${th.id}${settings.theme === th.id ? ' is-active' : ''}`}
                onClick={() => onChange({ theme: th.id })}
                aria-pressed={settings.theme === th.id}
              >
                <span className="theme-swatch__dot" aria-hidden="true" />
                {th.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row settings-row--stack">
          <div className="settings-row__text">
            <div className="settings-row__title">{t('settings.language')}</div>
            <div className="settings-row__desc">{t('settings.languageDesc')}</div>
          </div>
          <div className="lang-picker" role="group" aria-label={t('settings.language')}>
            {langs.map((l) => (
              <button
                key={l.id}
                className={`lang-btn${settings.lang === l.id ? ' is-active' : ''}`}
                onClick={() => onChange({ lang: l.id })}
                aria-pressed={settings.lang === l.id}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <Row
          title={t('settings.hard')}
          desc={gameInProgress ? t('settings.hardLocked') : t('settings.hardDesc')}
        >
          <Toggle
            checked={settings.hardMode}
            disabled={gameInProgress}
            onChange={(v) => onChange(v ? { hardMode: true } : { hardMode: false, extremeMode: false })}
          />
        </Row>
        <Row title={t('settings.extreme')} desc={t('settings.extremeDesc')}>
          <Toggle
            checked={settings.extremeMode}
            disabled={gameInProgress}
            onChange={(v) => onChange(v ? { extremeMode: true, hardMode: true } : { extremeMode: false })}
          />
        </Row>
        <Row title={t('settings.contrast')} desc={t('settings.contrastDesc')}>
          <Toggle
            checked={settings.highContrast}
            onChange={(v) => onChange({ highContrast: v })}
          />
        </Row>
        <Row title={t('settings.autoStats')} desc={t('settings.autoStatsDesc')}>
          <Toggle
            checked={settings.autoStats}
            onChange={(v) => onChange({ autoStats: v })}
          />
        </Row>
        <Row
          title={t('settings.install')}
          desc={installed ? t('settings.installedDesc') : t('settings.installDesc')}
        >
          <button
            type="button"
            className={`pwa-install${installed ? ' is-installed' : ''}`}
            disabled={installed || !installPrompt}
            onClick={installApp}
          >
            {installed ? `✓ ${t('settings.installed')}` : installPrompt ? `↓ ${t('settings.installButton')}` : t('settings.installMenu')}
          </button>
        </Row>
        {!installed && (
          <section className="install-guide" aria-labelledby="install-guide-title">
            <div className="install-guide__head">
              <span aria-hidden="true">📲</span>
              <div>
                <b id="install-guide-title">{t('install.guideTitle')}</b>
                <small>{t('install.guideDesc')}</small>
              </div>
            </div>
            <div className="install-guide__platforms">
              <div className="install-platform">
                <strong><span aria-hidden="true">●</span> Android · Chrome</strong>
                <ol>
                  <li>{t('install.android1')}</li>
                  <li>{t('install.android2')}</li>
                  <li>{t('install.android3')}</li>
                </ol>
              </div>
              <div className="install-platform">
                <strong><span aria-hidden="true">●</span> iPhone · Safari</strong>
                <ol>
                  <li>{t('install.ios1')}</li>
                  <li>{t('install.ios2')}</li>
                  <li>{t('install.ios3')}</li>
                </ol>
              </div>
            </div>
            <p className="install-guide__offline">✓ {t('install.offline')}</p>
          </section>
        )}
      </div>
      <p className="settings-credit">{t('settings.credit')}</p>
      <p className="settings-legal">
        <a href="/privacy.html">{t('settings.privacy')}</a>
        <span aria-hidden="true"> · </span>
        <a href="/terms.html">{t('settings.terms')}</a>
      </p>
    </Modal>
  )
}
