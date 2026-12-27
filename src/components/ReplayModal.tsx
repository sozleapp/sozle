import { useMemo, useState } from 'react'
import { evaluateGuess } from '../lib/game'
import { Modal } from './Modal'
import { useT } from '../lib/i18n'
import { ReplayIcon, VideoShareIcon } from './ShareIcons'

interface Props {
  open: boolean
  onClose: () => void
  guesses: string[]
  answer: string
  onShareVideo: () => void
  sharing: boolean
}

export function ReplayModal({ open, onClose, guesses, answer, onShareVideo, sharing }: Props) {
  const t = useT()
  const [cycle, setCycle] = useState(0)
  const rows = useMemo(() => guesses.map((guess) => evaluateGuess(guess, answer)), [guesses, answer])
  return (
    <Modal open={open} onClose={onClose} title={t('replay.title')} className="modal--replay">
      <div className="replay">
        <div className="replay__stage" key={cycle} aria-label={t('replay.title')}>
          <div className="replay__brand"><span>S.</span><b>Sözlə</b></div>
          <div className="replay__grid">
            {rows.map((row, rowIndex) => (
              <div className="replay__row" key={rowIndex} style={{ ['--replay-row' as string]: rowIndex }}>
                {row.map((cell, cellIndex) => (
                  <i
                    key={cellIndex}
                    className={`replay__tile replay__tile--${cell.state}`}
                    style={{ ['--replay-col' as string]: cellIndex }}
                  />
                ))}
              </div>
            ))}
          </div>
          <p>{t('replay.caption', { n: guesses.length })}</p>
        </div>
        <div className="replay__actions">
          <button type="button" className="btn replay-action" onClick={() => setCycle((value) => value + 1)}><ReplayIcon /> <span>{t('replay.playAgain')}</span></button>
          <button type="button" className="btn btn--primary" onClick={onShareVideo} disabled={sharing}>
            {!sharing && <VideoShareIcon />}<span>{sharing ? t('replay.rendering') : t('replay.shareVideo')}</span>
          </button>
        </div>
        <p className="replay__note">{t('replay.note')}</p>
      </div>
    </Modal>
  )
}
