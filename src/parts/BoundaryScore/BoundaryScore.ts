import * as CharacterCategory from '../CharacterCategory/CharacterCategory.ts'
import type { GraphemeSequence } from '../GraphemeSequence/GraphemeSequence.ts'
import { getCategoryAt } from '../GraphemeSequence/GraphemeSequence.ts'

const categoryScores: readonly number[] = [
  0, // Word
  3, // Space
  2, // Other
  10, // LineBreak
  10, // End
]

/**
 * How good the position between `offset - 1` and `offset` is as the start or end of a change.
 * Higher is better. Positions inside a word score lowest, the start of a line scores highest.
 */
export const getBoundaryScore = (sequence: GraphemeSequence, offset: number): number => {
  const previous = getCategoryAt(sequence, offset - 1)
  const next = getCategoryAt(sequence, offset)
  if (previous === CharacterCategory.LineBreak) {
    return 150
  }
  let score = 0
  if (previous !== next) {
    score += 10
    if ((previous === CharacterCategory.Word) !== (next === CharacterCategory.Word)) {
      score += 5
    }
  }
  return score + categoryScores[previous] + categoryScores[next]
}
