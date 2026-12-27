import { memo } from 'react'
import type { CellState } from '../hooks/useGame'
import { REVEAL_STAGGER_MS } from '../hooks/useGame'
import { azUpperChar } from '../lib/az'

interface TileProps {
  letter: string
  state: CellState
  /** This tile belongs to the row currently doing the flip reveal. */
  reveal: boolean
  /** Statically coloured (an older, already-revealed guess). */
  revealed: boolean
  /** Column index — drives the staggered reveal / win-bounce delay. */
  index: number
  /** Win celebration bounce. */
  jump: boolean
}

function TileComponent({ letter, state, reveal, revealed, index, jump }: TileProps) {
  const cls = ['tile']
  if (letter) cls.push('tile--filled')
  if (reveal) cls.push('tile--reveal')
  if (revealed) cls.push('tile--revealed')
  if (jump) cls.push('tile--jump')

  // Only colour tiles that carry an evaluation state.
  const isEval = state === 'correct' || state === 'present' || state === 'absent'
  if (isEval && (reveal || revealed)) cls.push(`tile--${state}`)

  const style: React.CSSProperties = {}
  if (reveal) style.animationDelay = `${index * REVEAL_STAGGER_MS}ms`
  if (jump) style.animationDelay = `${index * 90}ms`

  // role="img" makes aria-label valid here (plain divs may not carry one).
  return (
    <div
      className={cls.join(' ')}
      style={style}
      role="img"
      aria-label={letter ? azUpperChar(letter) : 'boş'}
    >
      <span className="tile__flipper" aria-hidden="true">
        <span className="tile__face tile__face--front">
          <span className="tile__letter">{letter ? azUpperChar(letter) : ''}</span>
        </span>
        <span className="tile__face tile__face--back">
          <span className="tile__letter">{letter ? azUpperChar(letter) : ''}</span>
        </span>
      </span>
      <span className="tile__glyph" aria-hidden="true">
        {letter ? azUpperChar(letter) : ''}
      </span>
    </div>
  )
}

export const Tile = memo(TileComponent)
