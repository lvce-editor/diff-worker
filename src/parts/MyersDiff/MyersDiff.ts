// Linear space variant of "An O(ND) Difference Algorithm and Its Variations" by Eugene W. Myers,
// following the bisect approach of diff-match-patch by Google (License Apache-2.0).
// Memory is O(N + M); there is no N * M matrix.

import type { SequenceDiff } from '../SequenceDiff/SequenceDiff.ts'

export interface Budget {
  remaining: number
}

export const createBudget = (maxWork: number): Budget => {
  return { remaining: maxWork }
}

interface SplitPoint {
  readonly x: number
  readonly y: number
}

const pushDiff = (diffs: SequenceDiff[], start1: number, end1: number, start2: number, end2: number): void => {
  if (start1 === end1 && start2 === end2) {
    return
  }
  const last = diffs.at(-1)
  if (last && last.end1 === start1 && last.end2 === start2) {
    diffs[diffs.length - 1] = {
      end1,
      end2,
      start1: last.start1,
      start2: last.start2,
    }
    return
  }
  diffs.push({ end1, end2, start1, start2 })
}

const bisect = (
  a: Int32Array,
  aStart: number,
  aEnd: number,
  b: Int32Array,
  bStart: number,
  bEnd: number,
  budget: Budget,
): SplitPoint | undefined | null => {
  const length1 = aEnd - aStart
  const length2 = bEnd - bStart
  const maxD = Math.ceil((length1 + length2) / 2)
  const vOffset = maxD
  const vLength = 2 * maxD + 2
  const v1 = new Int32Array(vLength).fill(-1)
  const v2 = new Int32Array(vLength).fill(-1)
  v1[vOffset + 1] = 0
  v2[vOffset + 1] = 0
  const delta = length1 - length2
  const front = delta % 2 !== 0
  let k1Start = 0
  let k1End = 0
  let k2Start = 0
  let k2End = 0
  for (let d = 0; d < maxD; d++) {
    for (let k1 = -d + k1Start; k1 <= d - k1End; k1 += 2) {
      const k1Offset = vOffset + k1
      let x1 = k1 === -d || (k1 !== d && v1[k1Offset - 1] < v1[k1Offset + 1]) ? v1[k1Offset + 1] : v1[k1Offset - 1] + 1
      let y1 = x1 - k1
      const snakeStart = x1
      while (x1 < length1 && y1 < length2 && a[aStart + x1] === b[bStart + y1]) {
        x1++
        y1++
      }
      budget.remaining -= 1 + x1 - snakeStart
      if (budget.remaining < 0) {
        return undefined
      }
      v1[k1Offset] = x1
      if (x1 > length1) {
        k1End += 2
      } else if (y1 > length2) {
        k1Start += 2
      } else if (front) {
        const k2Offset = vOffset + delta - k1
        if (k2Offset >= 0 && k2Offset < vLength && v2[k2Offset] !== -1) {
          const x2 = length1 - v2[k2Offset]
          if (x1 >= x2) {
            return { x: aStart + x1, y: bStart + y1 }
          }
        }
      }
    }
    for (let k2 = -d + k2Start; k2 <= d - k2End; k2 += 2) {
      const k2Offset = vOffset + k2
      let x2 = k2 === -d || (k2 !== d && v2[k2Offset - 1] < v2[k2Offset + 1]) ? v2[k2Offset + 1] : v2[k2Offset - 1] + 1
      let y2 = x2 - k2
      const snakeStart = x2
      while (x2 < length1 && y2 < length2 && a[aEnd - x2 - 1] === b[bEnd - y2 - 1]) {
        x2++
        y2++
      }
      budget.remaining -= 1 + x2 - snakeStart
      if (budget.remaining < 0) {
        return undefined
      }
      v2[k2Offset] = x2
      if (x2 > length1) {
        k2End += 2
      } else if (y2 > length2) {
        k2Start += 2
      } else if (!front) {
        const k1Offset = vOffset + delta - k2
        if (k1Offset >= 0 && k1Offset < vLength && v1[k1Offset] !== -1) {
          const x1 = v1[k1Offset]
          const y1 = vOffset + x1 - k1Offset
          if (x1 >= length1 - x2) {
            return { x: aStart + x1, y: bStart + y1 }
          }
        }
      }
    }
  }
  // no common elements
  return null
}

const diffRange = (
  a: Int32Array,
  aStart: number,
  aEnd: number,
  b: Int32Array,
  bStart: number,
  bEnd: number,
  diffs: SequenceDiff[],
  budget: Budget,
): boolean => {
  while (aStart < aEnd && bStart < bEnd && a[aStart] === b[bStart]) {
    aStart++
    bStart++
  }
  while (aStart < aEnd && bStart < bEnd && a[aEnd - 1] === b[bEnd - 1]) {
    aEnd--
    bEnd--
  }
  if (aStart === aEnd || bStart === bEnd) {
    pushDiff(diffs, aStart, aEnd, bStart, bEnd)
    return true
  }
  const split = bisect(a, aStart, aEnd, b, bStart, bEnd, budget)
  if (split === undefined) {
    return false
  }
  const isProgress = split !== null && (split.x !== aStart || split.y !== bStart) && (split.x !== aEnd || split.y !== bEnd)
  if (!isProgress) {
    pushDiff(diffs, aStart, aEnd, bStart, bEnd)
    return true
  }
  return diffRange(a, aStart, split.x, b, bStart, split.y, diffs, budget) && diffRange(a, split.x, aEnd, b, split.y, bEnd, diffs, budget)
}

/**
 * Computes the differences between two sequences.
 * Returns `undefined` when the diff needs more steps than the remaining budget.
 */
export const diff = (a: Int32Array, b: Int32Array, budget: Budget): readonly SequenceDiff[] | undefined => {
  const diffs: SequenceDiff[] = []
  if (!diffRange(a, 0, a.length, b, 0, b.length, diffs, budget)) {
    return undefined
  }
  return diffs
}
