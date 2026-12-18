// Post-processing of character diffs, modeled on the refinement step of
// VS Code's DefaultLinesDiffComputer (https://github.com/microsoft/vscode, License MIT).

import { getBoundaryScore } from '../BoundaryScore/BoundaryScore.ts'
import type { GraphemeSequence } from '../GraphemeSequence/GraphemeSequence.ts'
import { countNonWhitespace, isWordAt } from '../GraphemeSequence/GraphemeSequence.ts'
import type { SequenceDiff } from '../SequenceDiff/SequenceDiff.ts'

const maxShift = 100

const join = (first: SequenceDiff, second: SequenceDiff): SequenceDiff => {
  return {
    end1: Math.max(first.end1, second.end1),
    end2: Math.max(first.end2, second.end2),
    start1: Math.min(first.start1, second.start1),
    start2: Math.min(first.start2, second.start2),
  }
}

/**
 * Merges diffs that touch or overlap.
 */
export const normalize = (diffs: readonly SequenceDiff[]): readonly SequenceDiff[] => {
  const result: SequenceDiff[] = []
  for (const diff of diffs) {
    const last = result.at(-1)
    if (last && (diff.start1 <= last.end1 || diff.start2 <= last.end2)) {
      result[result.length - 1] = join(last, diff)
    } else {
      result.push(diff)
    }
  }
  return result
}

const shiftDiff = (
  diff: SequenceDiff,
  sequence1: GraphemeSequence,
  sequence2: GraphemeSequence,
  previous: SequenceDiff | undefined,
  next: SequenceDiff | undefined,
): SequenceDiff => {
  const isInsertion = diff.start1 === diff.end1
  const isDeletion = diff.start2 === diff.end2
  if (isInsertion === isDeletion) {
    return diff
  }
  // the side that contains the change and the side that contains only a position
  const changed = isInsertion ? sequence2 : sequence1
  const other = isInsertion ? sequence1 : sequence2
  const start = isInsertion ? diff.start2 : diff.start1
  const end = isInsertion ? diff.end2 : diff.end1
  const position = isInsertion ? diff.start1 : diff.start2
  const minChanged = previous ? (isInsertion ? previous.end2 : previous.end1) : 0
  const minOther = previous ? (isInsertion ? previous.end1 : previous.end2) : 0
  const maxChanged = next ? (isInsertion ? next.start2 : next.start1) : changed.length
  const maxOther = next ? (isInsertion ? next.start1 : next.start2) : other.length

  let before = 0
  while (
    before < maxShift &&
    start - before - 1 >= minChanged &&
    position - before - 1 >= minOther &&
    changed.ids[start - before - 1] === changed.ids[end - before - 1]
  ) {
    before++
  }
  let after = 0
  while (after < maxShift && end + after < maxChanged && position + after < maxOther && changed.ids[start + after] === changed.ids[end + after]) {
    after++
  }
  if (before === 0 && after === 0) {
    return diff
  }
  let bestDelta = 0
  let bestScore = -1
  for (let delta = -before; delta <= after; delta++) {
    const score = getBoundaryScore(changed, start + delta) + getBoundaryScore(changed, end + delta) + getBoundaryScore(other, position + delta)
    if (score > bestScore) {
      bestScore = score
      bestDelta = delta
    }
  }
  return {
    end1: diff.end1 + bestDelta,
    end2: diff.end2 + bestDelta,
    start1: diff.start1 + bestDelta,
    start2: diff.start2 + bestDelta,
  }
}

/**
 * Moves insertions and deletions that could be placed at several positions
 * to the position with the best word and line boundaries.
 */
export const shiftToBetterPositions = (
  sequence1: GraphemeSequence,
  sequence2: GraphemeSequence,
  diffs: readonly SequenceDiff[],
): readonly SequenceDiff[] => {
  const result: SequenceDiff[] = []
  for (let i = 0; i < diffs.length; i++) {
    result.push(shiftDiff(diffs[i], sequence1, sequence2, result.at(-1), diffs[i + 1]))
  }
  return normalize(result)
}

const countWordBackward = (sequence: GraphemeSequence, offset: number, min: number): number => {
  let count = 0
  while (offset - count - 1 >= min && isWordAt(sequence, offset - count - 1)) {
    count++
  }
  return count
}

const countWordForward = (sequence: GraphemeSequence, offset: number, max: number): number => {
  let count = 0
  while (offset + count < max && isWordAt(sequence, offset + count)) {
    count++
  }
  return count
}

// Like VS Code, a partially changed word is highlighted entirely when less than
// two thirds of its characters (counted on both sides) are unchanged.
const shouldExtend = (equalWordLength: number, changedWordLength: number): boolean => {
  return changedWordLength > 0 && equalWordLength > 0 && 3 * equalWordLength < 2 * (equalWordLength + changedWordLength)
}

/**
 * Extends diffs that start or end inside a word to the whole word,
 * when most of that word changed.
 */
export const extendToWords = (sequence1: GraphemeSequence, sequence2: GraphemeSequence, diffs: readonly SequenceDiff[]): readonly SequenceDiff[] => {
  const result: SequenceDiff[] = []
  for (let i = 0; i < diffs.length; i++) {
    const diff = diffs[i]
    const previous = result.at(-1)
    const next = diffs[i + 1]
    const min1 = previous ? previous.end1 : 0
    const max1 = next ? next.start1 : sequence1.length
    // unchanged word characters directly before and after the diff, identical on both sides
    const equalBefore = countWordBackward(sequence1, diff.start1, min1)
    const equalAfter = countWordForward(sequence1, diff.end1, max1)
    const changedStart1 = countWordForward(sequence1, diff.start1, diff.end1)
    const changedStart2 = countWordForward(sequence2, diff.start2, diff.end2)
    const changedEnd1 = countWordBackward(sequence1, diff.end1, diff.start1)
    const changedEnd2 = countWordBackward(sequence2, diff.end2, diff.start2)
    const isInsideOneWord = changedStart1 === diff.end1 - diff.start1 && changedStart2 === diff.end2 - diff.start2
    let extendBefore = 0
    let extendAfter = 0
    if (isInsideOneWord) {
      if (shouldExtend(2 * (equalBefore + equalAfter), changedStart1 + changedStart2)) {
        extendBefore = equalBefore
        extendAfter = equalAfter
      }
    } else {
      if (shouldExtend(2 * equalBefore, changedStart1 + changedStart2)) {
        extendBefore = equalBefore
      }
      if (shouldExtend(2 * equalAfter, changedEnd1 + changedEnd2)) {
        extendAfter = equalAfter
      }
    }
    result.push({
      end1: diff.end1 + extendAfter,
      end2: diff.end2 + extendAfter,
      start1: diff.start1 - extendBefore,
      start2: diff.start2 - extendBefore,
    })
  }
  return normalize(result)
}

/**
 * Joins diffs that are separated by at most two unchanged characters.
 */
export const removeShortMatches = (diffs: readonly SequenceDiff[]): readonly SequenceDiff[] => {
  const result: SequenceDiff[] = []
  for (const diff of diffs) {
    const last = result.at(-1)
    if (last && (diff.start1 - last.end1 <= 2 || diff.start2 - last.end2 <= 2)) {
      result[result.length - 1] = join(last, diff)
    } else {
      result.push(diff)
    }
  }
  return result
}

const getSize = (diff: SequenceDiff): number => {
  return diff.end1 - diff.start1 + diff.end2 - diff.start2
}

/**
 * Joins long diffs that are separated only by very short unchanged text,
 * so that unrelated text is shown as one change instead of many fragments.
 */
export const removeVeryShortMatchingTextBetweenLongDiffs = (sequence1: GraphemeSequence, diffs: readonly SequenceDiff[]): readonly SequenceDiff[] => {
  let current = diffs
  for (let iteration = 0; iteration < 10; iteration++) {
    const result: SequenceDiff[] = []
    let changed = false
    for (const diff of current) {
      const last = result.at(-1)
      if (last && countNonWhitespace(sequence1, last.end1, diff.start1) <= 4 && (getSize(last) > 5 || getSize(diff) > 5)) {
        result[result.length - 1] = join(last, diff)
        changed = true
      } else {
        result.push(diff)
      }
    }
    current = result
    if (!changed) {
      break
    }
  }
  return current
}
