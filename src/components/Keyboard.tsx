import { memo } from 'react'
import { KEYBOARD_ROWS } from '../lib/keyboard'
import { azUpperChar } from '../lib/az'
import type { KeyState } from '../lib/game'
import { useT } from '../lib/i18n'

interface KeyboardProps {
  keyStates: Record<string, KeyState>
  onKey: (letter: string) => void
  onEnter: () => void
  onBackspace: () => void
  disabled: boolean
}

function Key({
  label,
  onPress,
  state,
  wide,
  variant,
  ariaLabel,
  disabled,
}: {
  label: React.ReactNode
  onPress: () => void
  state?: KeyState
  wide?: boolean
  variant?: 'enter' | 'back'
  ariaLabel?: string
  disabled: boolean
}) {
  const cls = ['key']
  if (wide) cls.push('key--wide')
  if (variant) cls.push(`key--${variant}`)
  if (state && state !== 'unused') cls.push(`key--${state}`)
  return (
    <button
      type="button"
      className={cls.join(' ')}
      data-state={state ?? 'unused'}
      onPointerDown={(event) => {
        if (event.pointerType !== 'mouse' || event.button === 0) {
          event.preventDefault()
          onPress()
        }
      }}
      onClick={(event) => {
        // Keyboard activation has no pointer event and reports detail=0.
        // Mouse, pen and touch are handled above exactly once.
        if (event.detail === 0) onPress()
      }}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {label}
    </button>
  )
}

function KeyboardComponent({
  keyStates,
  onKey,
  onEnter,
  onBackspace,
  disabled,
}: KeyboardProps) {
  const t = useT()
  const [top, mid, bottom] = KEYBOARD_ROWS
  const letterKey = (letter: string) => (
    <Key
      key={letter}
      label={azUpperChar(letter)}
      onPress={() => onKey(letter)}
      state={keyStates[letter]}
      disabled={disabled}
    />
  )

  // Grid rows (see index.css): every letter key ends up exactly the same
  // width; Backspace (left) and Enter (right) flank the short bottom row at
  // 1.5× a letter key — big, symmetric, hard-to-miss targets.
  return (
    <div className="keyboard" role="group" aria-label={t('a11y.keyboard')}>
      <div className="keyboard__desktop">
        <div className="keyboard__row keyboard__row--r12">{top.map(letterKey)}</div>
        <div className="keyboard__row keyboard__row--r11">{mid.map(letterKey)}</div>
        <div className="keyboard__row keyboard__row--acts">
          <Key label={<BackspaceIcon />} onPress={onBackspace} wide variant="back" ariaLabel={t('keyboard.backspace')} disabled={disabled} />
          {bottom.map(letterKey)}
          <Key label={t('keyboard.enterShort')} ariaLabel={t('keyboard.enter')} onPress={onEnter} wide variant="enter" disabled={disabled} />
        </div>
      </div>
    </div>
  )
}

function BackspaceIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <path
        d="M21 5H8.5a2 2 0 0 0-1.5.68L2.3 11.3a1 1 0 0 0 0 1.4L7 18.3a2 2 0 0 0 1.5.7H21a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="m11 9.5 5 5m0-5-5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export const Keyboard = memo(KeyboardComponent)
