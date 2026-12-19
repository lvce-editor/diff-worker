import { expect, test } from '@jest/globals'
import * as ComputeLineDiff from '../src/parts/ComputeLineDiff/ComputeLineDiff.ts'

const moved = ['function moved() {', '  const a = 1', '  const b = 2', '  const c = 3', '  const d = 4', '  return a + b + c + d', '}']

const before = [
  'import { first } from "./first"',
  'const config = loadConfig()',
  'export const start = () => {',
  '  return config',
  '}',
  '',
  'export const stop = () => {',
  '  return null',
  '}',
  '',
]

const after = [
  'const other = 5',
  'export const finish = () => {',
  '  return other',
  '}',
  '',
  'export const reset = () => {',
  '  return 0',
  '}',
  '',
  'export const done = true',
]

test('identical', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b'], ['a', 'b'])).toEqual([])
})

test('empty before', () => {
  expect(ComputeLineDiff.computeLineDiff([], ['a', 'b'])).toEqual([{ modifiedEnd: 2, modifiedStart: 0, originalEnd: 0, originalStart: 0 }])
})

test('empty after', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b'], [])).toEqual([{ modifiedEnd: 0, modifiedStart: 0, originalEnd: 2, originalStart: 0 }])
})

test('single insert', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'c'], ['a', 'b', 'c'])).toEqual([
    { modifiedEnd: 2, modifiedStart: 1, originalEnd: 1, originalStart: 1 },
  ])
})

test('single delete', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b', 'c'], ['a', 'c'])).toEqual([
    { modifiedEnd: 1, modifiedStart: 1, originalEnd: 2, originalStart: 1 },
  ])
})

test('single replace', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual([
    { modifiedEnd: 2, modifiedStart: 1, originalEnd: 2, originalStart: 1 },
  ])
})

test('multiple separated hunks', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b', 'c', 'd', 'e'], ['A', 'b', 'c', 'D', 'e'])).toEqual([
    { modifiedEnd: 1, modifiedStart: 0, originalEnd: 1, originalStart: 0 },
    { modifiedEnd: 4, modifiedStart: 3, originalEnd: 4, originalStart: 3 },
  ])
})

test('moved block produces one deletion and one insertion of the block', () => {
  const linesA = [...before, ...moved, ...after]
  const linesB = [...before, ...after, ...moved]
  expect(ComputeLineDiff.computeLineDiff(linesA, linesB)).toEqual([
    { modifiedEnd: 10, modifiedStart: 10, originalEnd: 17, originalStart: 10 },
    { modifiedEnd: 27, modifiedStart: 20, originalEnd: 27, originalStart: 27 },
  ])
})

test('duplicated closing braces and blank lines do not create spurious matches', () => {
  const linesA = ['function a() {', '  return 1', '}', '', 'function b() {', '  return 2', '}']
  const linesB = ['function a() {', '  return 1', '}', '', 'function c() {', '  return 3', '}', '', 'function b() {', '  return 2', '}']
  expect(ComputeLineDiff.computeLineDiff(linesA, linesB)).toEqual([{ modifiedEnd: 8, modifiedStart: 4, originalEnd: 4, originalStart: 4 }])
})

test('a lone closing brace between two edits does not split them into separate hunks', () => {
  expect(ComputeLineDiff.computeLineDiff(['a', 'b', '}', 'c'], ['x', 'y', '}', 'z'])).toEqual([
    { modifiedEnd: 4, modifiedStart: 0, originalEnd: 4, originalStart: 0 },
  ])
})

test('large file with many small hunks finishes within the time budget', () => {
  const linesA = Array.from({ length: 30_000 }, (_, index) => `line ${index}`)
  const linesB = [...linesA]
  for (let hunk = 0; hunk < 225; hunk++) {
    linesB[hunk * 133 + 50] = `changed ${hunk}`
  }
  const start = performance.now()
  const hunks = ComputeLineDiff.computeLineDiff(linesA, linesB)
  const elapsed = performance.now() - start
  expect(hunks).toHaveLength(225)
  expect(hunks[0]).toEqual({ modifiedEnd: 51, modifiedStart: 50, originalEnd: 51, originalStart: 50 })
  expect(elapsed).toBeLessThan(5000)
})
