import { memo } from 'react'
import { Tile } from './Tile'
import type { Cell } from '../hooks/useGame'

interface BoardProps {
  board: Cell[][]
  tileSize: number
  revealingRow: number | null
  shakeRow: number | null
  jumpRow: number | null
  guessesCount: number
}

function BoardComponent({
  board,
  tileSize,
  revealingRow,
  shakeRow,
  jumpRow,
  guessesCount,
}: BoardProps) {
  return (
    <div className="board" style={{ ['--tile-size' as string]: `${tileSize}px` }}>
      {board.map((row, r) => {
        const rowCls = ['board__row']
        if (shakeRow === r) rowCls.push('board__row--shake')
        return (
          <div className={rowCls.join(' ')} key={r}>
            {row.map((cell, c) => (
              <Tile
                key={c}
                index={c}
                letter={cell.letter}
                state={cell.state}
                reveal={revealingRow === r}
                revealed={r < guessesCount && revealingRow !== r}
                jump={jumpRow === r}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

export const Board = memo(BoardComponent)
