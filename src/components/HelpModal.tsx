import { Modal } from './Modal'
import { useT } from '../lib/i18n'

type ClueState = 'correct' | 'present' | 'absent'

function ExampleRow({
  word,
  highlight,
  state,
  title,
  explanation,
}: {
  word: string
  highlight: number
  state: ClueState
  title: string
  explanation: string
}) {
  return (
    <div className={`help-game-row help-game-row--${state}`}>
      <div className="help-game-row__word" aria-label={word}>
        {[...word].map((letter, index) => (
          <span
            key={`${letter}-${index}`}
            className={`help-game-row__tile${index === highlight ? ` is-${state}` : ''}`}
          >
            {letter}
          </span>
        ))}
      </div>
      <div className="help-game-row__copy">
        <i aria-hidden="true" />
        <div><b>{title}</b><span>{explanation}</span></div>
      </div>
    </div>
  )
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  return (
    <Modal open={open} onClose={onClose} title={t('help.title')} className="modal--help">
      <div className="help help--examples">
        <section className="help-intro">
          <div className="help-intro__badge"><b>6</b><span>{t('help.tries')}</span></div>
          <div>
            <span className="help-intro__eyebrow">{t('help.eyebrow')}</span>
            <h3>{t('help.heroTitle')}</h3>
            <p>{t('help.heroText')}</p>
          </div>
        </section>

        <section className="help-game" aria-labelledby="help-example-title">
          <div className="help-game__head">
            <div><span>01</span><h3 id="help-example-title">{t('help.exampleGameplay')}</h3></div>
            <small>{t('help.exampleHint')}</small>
          </div>
          <div className="help-game__rows">
            <ExampleRow
              word="SALAM"
              highlight={0}
              state="correct"
              title={t('help.correctTitle')}
              explanation={t('help.ruleCorrectShort')}
            />
            <ExampleRow
              word="QƏLƏM"
              highlight={1}
              state="present"
              title={t('help.presentTitle')}
              explanation={t('help.rulePresentShort')}
            />
            <ExampleRow
              word="KİTAB"
              highlight={0}
              state="absent"
              title={t('help.absentTitle')}
              explanation={t('help.ruleAbsentShort')}
            />
          </div>
        </section>

        <section className="help-quickbar" aria-label={t('help.stepsLabel')}>
          <div><b>1</b><span>{t('help.stepType')}</span></div>
          <i aria-hidden="true">→</i>
          <div><b>2</b><span>{t('help.stepCheck')}</span></div>
          <i aria-hidden="true">→</i>
          <div><b>3</b><span>{t('help.stepLearn')}</span></div>
        </section>

        <section className="help-footer-card">
          <div className="help-mode-pills">
            <span>☀️ {t('mode.daily')}</span>
            <span>∞ {t('mode.unlimited')}</span>
            <span>{t('mode.blitz')}</span>
            <span>🎯 {t('mode.precision')}</span>
            <span>♾ {t('mode.marathon')}</span>
          </div>
          <p><b>{t('help.hardTitle')}:</b> {t('help.hardDescShort')}</p>
        </section>

        <button type="button" className="btn btn--primary help-done" onClick={onClose}>
          {t('help.gotIt')}
        </button>
      </div>
    </Modal>
  )
}
