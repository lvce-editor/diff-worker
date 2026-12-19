// Line hunks computed with the linear-space Myers O(ND) algorithm (see MyersDiff).
// Cleanup mirrors the intent of VS Code's DefaultLinesDiffComputer
// (MIT, src/vs/editor/common/diff/defaultLinesDiffComputer/): short matches made only of
// blank or closing-punctuation lines are not treated as real correspondences between changes.

import * as Assert from '../Assert/Assert.ts'
import type { DiffOptions } from '../DiffOptions/DiffOptions.ts'
import * as DiffOptionsModule from '../DiffOptions/DiffOptions.ts'
import * as GetComparableLines from '../GetComparableLines/GetComparableLines.ts'
import * as MyersDiff from '../MyersDiff/MyersDiff.ts'
import type { SequenceDiff } from '../SequenceDiff/SequenceDiff.ts'

/**
 * A changed region. Ranges are half-open and 0-based, so a pure insertion or
 * deletion has an empty range on the side without lines.
 */
export interface LineDiffHunk {
  readonly originalStart: number
  readonly originalEnd: number
  readonly modifiedStart: number
  readonly modifiedEnd: number
}

/** Longest run of unchanged lines that may be absorbed into the changes around it. */
const MAX_BOILERPLATE_GAP_LINES = 3

const boilerplateLinePattern = /^[\s})\];,]*$/

const toLineIds = (lines: readonly string[], idMap: Map<string, number>): Int32Array => {
  const ids = new Int32Array(lines.length)
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    let id = idMap.get(line)
    if (id === undefined) {
      id = idMap.size
      idMap.set(line, id)
    }
    ids[index] = id
  }
  return ids
}

const isBoilerplateGap = (lines: readonly string[], start: number, end: number): boolean => {
  if (end - start > MAX_BOILERPLATE_GAP_LINES) {
    return false
  }
  for (let index = start; index < end; index++) {
    if (!boilerplateLinePattern.test(lines[index])) {
      return false
    }
  }
  return true
}

/**
 * Merges two neighbouring changes when the unchanged lines between them are only
 * blank or closing-punctuation lines. Such lines match by accident, so keeping
 * them as separate hunks would split one edit into several spurious ones.
 */
const mergeAcrossBoilerplateGaps = (diffs: readonly SequenceDiff[], comparableLinesA: readonly string[]): SequenceDiff[] => {
  const result: SequenceDiff[] = []
  for (const diff of diffs) {
    const previous = result.at(-1)
    if (previous && isBoilerplateGap(comparableLinesA, previous.end1, diff.start1)) {
      result[result.length - 1] = {
        end1: diff.end1,
        end2: diff.end2,
        start1: previous.start1,
        start2: previous.start2,
      }
    } else {
      result.push(diff)
    }
  }
  return result
}

export const computeLineDiff = (linesA: readonly string[], linesB: readonly string[], options?: DiffOptions): readonly LineDiffHunk[] => {
  Assert.array(linesA)
  Assert.array(linesB)
  const ignoreTrimWhitespace = DiffOptionsModule.getIgnoreTrimWhitespace(options)
  const comparableLinesA = GetComparableLines.getComparableLines(linesA, ignoreTrimWhitespace)
  const comparableLinesB = GetComparableLines.getComparableLines(linesB, ignoreTrimWhitespace)
  const idMap = new Map<string, number>()
  const idsA = toLineIds(comparableLinesA, idMap)
  const idsB = toLineIds(comparableLinesB, idMap)
  // An unlimited budget never runs out, so the diff is always computed.
  const diffs = MyersDiff.diff(idsA, idsB, MyersDiff.createBudget(Number.POSITIVE_INFINITY))
  if (diffs === undefined) {
    throw new Error('Line diff exceeded its work budget')
  }
  return mergeAcrossBoilerplateGaps(diffs, comparableLinesA).map((diff): LineDiffHunk => ({
    modifiedEnd: diff.end2,
    modifiedStart: diff.start2,
    originalEnd: diff.end1,
    originalStart: diff.start1,
  }))
}
