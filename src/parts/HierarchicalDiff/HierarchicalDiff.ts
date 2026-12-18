import type { GraphemeSequence } from '../GraphemeSequence/GraphemeSequence.ts'
import * as CharacterCategory from '../CharacterCategory/CharacterCategory.ts'
import * as MyersDiff from '../MyersDiff/MyersDiff.ts'
import type { SequenceDiff } from '../SequenceDiff/SequenceDiff.ts'

interface TokenSequence {
  readonly ids: Int32Array
  /** grapheme index where each token starts, plus the sequence length at the end */
  readonly starts: Int32Array
}

const getTokenId = (idMap: Map<string, number>, sequence: GraphemeSequence, start: number, end: number): number => {
  const key = sequence.ids.subarray(start, end).join(',')
  let id = idMap.get(key)
  if (id === undefined) {
    id = idMap.size
    idMap.set(key, id)
  }
  return id
}

/**
 * Splits a grapheme sequence into tokens: each run of word characters is one token,
 * every other grapheme is a token of its own.
 */
const createTokens = (sequence: GraphemeSequence, idMap: Map<string, number>): TokenSequence => {
  const ids: number[] = []
  const starts: number[] = []
  let index = 0
  while (index < sequence.length) {
    const start = index
    index++
    if (sequence.categories[start] === CharacterCategory.Word) {
      while (index < sequence.length && sequence.categories[index] === CharacterCategory.Word) {
        index++
      }
    }
    ids.push(getTokenId(idMap, sequence, start, index))
    starts.push(start)
  }
  starts.push(sequence.length)
  return {
    ids: Int32Array.from(ids),
    starts: Int32Array.from(starts),
  }
}

/**
 * Diffs two grapheme sequences by first diffing their word tokens and then
 * diffing the graphemes within each changed token range. This keeps the
 * work small for large hunks where many words changed.
 * Returns `undefined` when the work exceeds `maxWork`.
 */
export const diff = (sequence1: GraphemeSequence, sequence2: GraphemeSequence, maxWork: number): readonly SequenceDiff[] | undefined => {
  const budget = MyersDiff.createBudget(maxWork)
  const tokenIdMap = new Map<string, number>()
  const tokens1 = createTokens(sequence1, tokenIdMap)
  const tokens2 = createTokens(sequence2, tokenIdMap)
  const tokenDiffs = MyersDiff.diff(tokens1.ids, tokens2.ids, budget)
  if (!tokenDiffs) {
    return undefined
  }
  const result: SequenceDiff[] = []
  for (const tokenDiff of tokenDiffs) {
    const start1 = tokens1.starts[tokenDiff.start1]
    const end1 = tokens1.starts[tokenDiff.end1]
    const start2 = tokens2.starts[tokenDiff.start2]
    const end2 = tokens2.starts[tokenDiff.end2]
    const graphemeDiffs = MyersDiff.diff(sequence1.ids.subarray(start1, end1), sequence2.ids.subarray(start2, end2), budget)
    if (!graphemeDiffs) {
      return undefined
    }
    for (const graphemeDiff of graphemeDiffs) {
      result.push({
        end1: start1 + graphemeDiff.end1,
        end2: start2 + graphemeDiff.end2,
        start1: start1 + graphemeDiff.start1,
        start2: start2 + graphemeDiff.start2,
      })
    }
  }
  return result
}
