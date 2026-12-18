import * as Assert from '../Assert/Assert.ts'
import type { GraphemeSequence } from '../GraphemeSequence/GraphemeSequence.ts'
import * as GraphemeSequenceModule from '../GraphemeSequence/GraphemeSequence.ts'
import type { InnerChangeRange, InnerChanges } from '../InnerChangeRange/InnerChangeRange.ts'
import * as HierarchicalDiff from '../HierarchicalDiff/HierarchicalDiff.ts'
import * as RefineSequenceDiffs from '../RefineSequenceDiffs/RefineSequenceDiffs.ts'
import type { SequenceDiff } from '../SequenceDiff/SequenceDiff.ts'

/**
 * Inner ranges are only returned when at least this share of the
 * non-whitespace characters of one side is unchanged.
 */
export const minSimilarity = 0.5

/**
 * Upper bound for the steps of the character diff. Above it, the hunk is
 * treated as too different to refine.
 */
export const maxDiffWork = 5_000_000

const emptyInnerChanges: InnerChanges = {
  leftRanges: [],
  rightRanges: [],
}

const getUnchangedRatio = (sequence: GraphemeSequence, diffs: readonly SequenceDiff[], side: 1 | 2): number => {
  let changedNonWhitespace = 0
  let changedTotal = 0
  for (const diff of diffs) {
    const start = side === 1 ? diff.start1 : diff.start2
    const end = side === 1 ? diff.end1 : diff.end2
    changedNonWhitespace += GraphemeSequenceModule.countNonWhitespace(sequence, start, end)
    changedTotal += end - start
  }
  const totalNonWhitespace = GraphemeSequenceModule.countNonWhitespace(sequence, 0, sequence.length)
  if (totalNonWhitespace === 0) {
    return (sequence.length - changedTotal) / sequence.length
  }
  return (totalNonWhitespace - changedNonWhitespace) / totalNonWhitespace
}

const toLineRanges = (sequence: GraphemeSequence, diffs: readonly SequenceDiff[], side: 1 | 2): readonly InnerChangeRange[] => {
  const ranges: InnerChangeRange[] = []
  for (const diff of diffs) {
    const start = side === 1 ? diff.start1 : diff.start2
    const end = side === 1 ? diff.end1 : diff.end2
    let lineIndex = -1
    let rangeStart = 0
    let rangeEnd = 0
    for (let index = start; index < end; index++) {
      if (sequence.ids[index] === GraphemeSequenceModule.lineBreakId) {
        continue
      }
      const graphemeLineIndex = sequence.lineIndices[index]
      if (graphemeLineIndex !== lineIndex) {
        if (lineIndex !== -1) {
          ranges.push({ end: rangeEnd, lineIndex, start: rangeStart })
        }
        lineIndex = graphemeLineIndex
        rangeStart = sequence.offsets[index]
      }
      rangeEnd = sequence.offsets[index] + sequence.lengths[index]
    }
    if (lineIndex !== -1) {
      ranges.push({ end: rangeEnd, lineIndex, start: rangeStart })
    }
  }
  return ranges
}

/**
 * Computes the changed characters within a hunk, given the lines of the hunk
 * on the left (original) and right (modified) side.
 *
 * Ranges are computed on grapheme clusters, so they never split surrogate pairs,
 * combining marks or emoji sequences. Ranges that start or end inside a mostly
 * changed word are extended to the whole word. When the two sides are too
 * different, no inner ranges are returned, as a whole-line highlight is more useful
 * than many small fragments.
 */
export const computeInnerChanges = (linesA: readonly string[], linesB: readonly string[]): InnerChanges => {
  Assert.array(linesA)
  Assert.array(linesB)
  const idMap = new Map<string, number>()
  const sequence1 = GraphemeSequenceModule.create(linesA, idMap)
  const sequence2 = GraphemeSequenceModule.create(linesB, idMap)
  if (sequence1.length === 0 || sequence2.length === 0) {
    return emptyInnerChanges
  }
  const rawDiffs = HierarchicalDiff.diff(sequence1, sequence2, maxDiffWork)
  if (!rawDiffs || rawDiffs.length === 0) {
    return emptyInnerChanges
  }
  let diffs = RefineSequenceDiffs.shiftToBetterPositions(sequence1, sequence2, rawDiffs)
  diffs = RefineSequenceDiffs.extendToWords(sequence1, sequence2, diffs)
  diffs = RefineSequenceDiffs.removeShortMatches(diffs)
  // joining short matches can produce diffs that now cover most of a word
  diffs = RefineSequenceDiffs.extendToWords(sequence1, sequence2, diffs)
  diffs = RefineSequenceDiffs.removeVeryShortMatchingTextBetweenLongDiffs(sequence1, diffs)
  const similarity = Math.max(getUnchangedRatio(sequence1, diffs, 1), getUnchangedRatio(sequence2, diffs, 2))
  if (similarity < minSimilarity) {
    return emptyInnerChanges
  }
  return {
    leftRanges: toLineRanges(sequence1, diffs, 1),
    rightRanges: toLineRanges(sequence2, diffs, 2),
  }
}
