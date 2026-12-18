import { expect, test } from '@jest/globals'
import * as MyersDiff from '../src/parts/MyersDiff/MyersDiff.ts'
import type { SequenceDiff } from '../src/parts/SequenceDiff/SequenceDiff.ts'

const toIds = (text: string): Int32Array => {
  return Int32Array.from(text, (char) => char.codePointAt(0) || 0)
}

const getLcsLength = (a: Int32Array, b: Int32Array): number => {
  const lengths: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1])
    }
  }
  return lengths[0][0]
}

const getEqualLength = (a: Int32Array, b: Int32Array, diffs: readonly SequenceDiff[]): number => {
  let index1 = 0
  let index2 = 0
  let equal = 0
  const checkEqual = (end1: number, end2: number): void => {
    expect(end1 - index1).toBe(end2 - index2)
    for (let offset = 0; offset < end1 - index1; offset++) {
      expect(a[index1 + offset]).toBe(b[index2 + offset])
    }
    equal += end1 - index1
  }
  for (const diff of diffs) {
    expect(diff.start1).toBeGreaterThanOrEqual(index1)
    expect(diff.start2).toBeGreaterThanOrEqual(index2)
    checkEqual(diff.start1, diff.start2)
    index1 = diff.end1
    index2 = diff.end2
  }
  checkEqual(a.length, b.length)
  return equal
}

test('equal sequences', () => {
  expect(MyersDiff.diff(toIds('abc'), toIds('abc'), MyersDiff.createBudget(1000))).toEqual([])
})

test('insertion', () => {
  expect(MyersDiff.diff(toIds('ac'), toIds('abc'), MyersDiff.createBudget(1000))).toEqual([{ end1: 1, end2: 2, start1: 1, start2: 1 }])
})

test('deletion', () => {
  expect(MyersDiff.diff(toIds('abc'), toIds('ac'), MyersDiff.createBudget(1000))).toEqual([{ end1: 2, end2: 1, start1: 1, start2: 1 }])
})

test('no common elements', () => {
  expect(MyersDiff.diff(toIds('abc'), toIds('xyz'), MyersDiff.createBudget(1000))).toEqual([{ end1: 3, end2: 3, start1: 0, start2: 0 }])
})

test('empty sequences', () => {
  expect(MyersDiff.diff(toIds(''), toIds('xy'), MyersDiff.createBudget(1000))).toEqual([{ end1: 0, end2: 2, start1: 0, start2: 0 }])
  expect(MyersDiff.diff(toIds(''), toIds(''), MyersDiff.createBudget(1000))).toEqual([])
})

test('returns a minimal diff for random sequences', () => {
  let seed = 7
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const randomIds = (length: number, alphabetSize: number): Int32Array => {
    return Int32Array.from({ length }, () => Math.floor(random() * alphabetSize))
  }
  for (let iteration = 0; iteration < 300; iteration++) {
    const a = randomIds(Math.floor(random() * 40), 1 + Math.floor(random() * 6))
    const b = randomIds(Math.floor(random() * 40), 1 + Math.floor(random() * 6))
    const diffs = MyersDiff.diff(a, b, MyersDiff.createBudget(1_000_000))
    expect(diffs).toBeDefined()
    expect(getEqualLength(a, b, diffs || [])).toBe(getLcsLength(a, b))
  }
})

test('returns undefined when the budget is exceeded', () => {
  expect(MyersDiff.diff(toIds('abcdefghij'), toIds('jihgfedcba'), MyersDiff.createBudget(3))).toBeUndefined()
})
