import { azLetters } from './az'

export type LetterState = 'correct' | 'present' | 'absent'
export type KeyState = LetterState | 'unused'

export interface EvaluatedLetter {
  letter: string
  state: LetterState
}

/**
 * Classic Wordle evaluation with correct duplicate-letter handling.
 *
 * Two passes:
 *   1. Mark exact-position matches as "correct" and consume them from a tally
 *      of the answer's remaining letters.
 *   2. For the rest, mark "present" only while unconsumed copies of that letter
 *      remain in the answer; otherwise "absent". This is what makes a guessed
 *      letter that appears twice but exists once in the answer show one yellow
 *      and one grey — matching the real game.
 */
export function evaluateGuess(guess: string, answer: string): EvaluatedLetter[] {
  const g = azLetters(guess)
  const a = azLetters(answer)
  const result: EvaluatedLetter[] = g.map((letter) => ({ letter, state: 'absent' }))

  // Tally of answer letters still available to match.
  const remaining = new Map<string, number>()
  for (const ch of a) remaining.set(ch, (remaining.get(ch) ?? 0) + 1)

  // Pass 1: correct positions.
  for (let i = 0; i < g.length; i++) {
    if (g[i] === a[i]) {
      result[i].state = 'correct'
      remaining.set(g[i], (remaining.get(g[i]) ?? 0) - 1)
    }
  }

  // Pass 2: present / absent for the rest.
  for (let i = 0; i < g.length; i++) {
    if (result[i].state === 'correct') continue
    const left = remaining.get(g[i]) ?? 0
    if (left > 0) {
      result[i].state = 'present'
      remaining.set(g[i], left - 1)
    }
  }

  return result
}

// Priority so a letter's keyboard hint never downgrades (correct beats present
// beats absent) as more guesses come in.
const RANK: Record<KeyState, number> = { unused: 0, absent: 1, present: 2, correct: 3 }

/** Merge a row's evaluation into the running per-key colour map. */
export function mergeKeyStates(
  current: Record<string, KeyState>,
  evaluation: EvaluatedLetter[],
): Record<string, KeyState> {
  const next = { ...current }
  for (const { letter, state } of evaluation) {
    const existing = next[letter] ?? 'unused'
    if (RANK[state] > RANK[existing]) next[letter] = state
  }
  return next
}
