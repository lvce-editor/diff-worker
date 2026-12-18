import { expect, test } from '@jest/globals'
import * as ComputeInnerChanges from '../src/parts/ComputeInnerChanges/ComputeInnerChanges.ts'
import type { InnerChangeRange } from '../src/parts/InnerChangeRange/InnerChangeRange.ts'

const getTexts = (lines: readonly string[], ranges: readonly InnerChangeRange[]): readonly string[] => {
  return ranges.map((range) => lines[range.lineIndex].slice(range.start, range.end))
}

interface NodeProcess {
  readonly memoryUsage: () => { readonly heapUsed: number }
}

const getHeapUsed = (): number => {
  const { process } = globalThis as unknown as { readonly process: NodeProcess }
  return process.memoryUsage().heapUsed
}

const getChangedTexts = (linesA: readonly string[], linesB: readonly string[]): { left: readonly string[]; right: readonly string[] } => {
  const { leftRanges, rightRanges } = ComputeInnerChanges.computeInnerChanges(linesA, linesB)
  return {
    left: getTexts(linesA, leftRanges),
    right: getTexts(linesB, rightRanges),
  }
}

test('small insertion highlights exactly the inserted text', () => {
  const linesA = ['  const scaled = input * weight + 5']
  const linesB = ['  const scaled = input * weight * 2 + 5']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [],
    rightRanges: [{ end: 35, lineIndex: 0, start: 31 }],
  })
  expect(getChangedTexts(linesA, linesB).right).toEqual([' * 2'])
})

test('small insertion without surrounding code', () => {
  expect(getChangedTexts(['weight + 5'], ['weight * 2 + 5'])).toEqual({
    left: [],
    right: [' * 2'],
  })
})

test('whole block replacement has no inner ranges', () => {
  const linesA = [
    '/**',
    ' * Computes the weighted score for bucket 7.',
    ' */',
    'export const computeScore7 = (input: number, weight: number): number => {',
    '  const scaled = input * weight + 7',
    '  if (scaled > 21) {',
    '    return clamp(scaled - 0)',
  ]
  const linesB = [
    'export class ScoreCache7 {',
    '  private readonly entries = new Map<string, number>()',
    '  get(key: string): number | undefined {',
    '    return this.entries.get(key)',
  ]
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
})

test('single unrelated line replacement has no inner ranges', () => {
  expect(ComputeInnerChanges.computeInnerChanges(['export const computeScore7 = 1'], ['export class ScoreCache7 {'])).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
})

test('changed digit inside a word is not extended to the whole word', () => {
  expect(getChangedTexts(['export const computeScore4 = 1'], ['export const computeScore5 = 1'])).toEqual({
    left: ['4'],
    right: ['5'],
  })
})

test('mostly changed word is extended to the whole word', () => {
  expect(getChangedTexts(['const value = 1'], ['const result = 1'])).toEqual({
    left: ['value'],
    right: ['result'],
  })
})

test('mostly changed word with a shared suffix is extended to the whole word', () => {
  expect(getChangedTexts(['const total = call(item1000, options)'], ['const total = call(changed1000, options)'])).toEqual({
    left: ['item1000'],
    right: ['changed1000'],
  })
})

test('appended character', () => {
  expect(getChangedTexts(['const x = getValue()'], ['const x = getValues()'])).toEqual({
    left: [],
    right: ['s'],
  })
})

test('emoji skin tone change covers the whole grapheme', () => {
  const linesA = ['thanks 👍🏻 ok']
  const linesB = ['thanks 👍🏽 ok']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [{ end: 11, lineIndex: 0, start: 7 }],
    rightRanges: [{ end: 11, lineIndex: 0, start: 7 }],
  })
  expect(getChangedTexts(linesA, linesB)).toEqual({
    left: ['👍🏻'],
    right: ['👍🏽'],
  })
})

test('zwj family emoji change covers the whole grapheme', () => {
  const linesA = ['family: 👨‍👩‍👧 here']
  const linesB = ['family: 👨‍👩‍👦 here']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [{ end: 16, lineIndex: 0, start: 8 }],
    rightRanges: [{ end: 16, lineIndex: 0, start: 8 }],
  })
})

test('emoji inserted next to another emoji does not split graphemes', () => {
  expect(getChangedTexts(['a 👨‍👩‍👧 b'], ['a 👨‍👩‍👧👍🏽 b'])).toEqual({
    left: [],
    right: ['👍🏽'],
  })
})

test('combining mark change covers the base character', () => {
  const linesA = ['cafe\u0301 au lait']
  const linesB = ['cafe\u0300 au lait']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [{ end: 5, lineIndex: 0, start: 3 }],
    rightRanges: [{ end: 5, lineIndex: 0, start: 3 }],
  })
})

test('removed combining mark', () => {
  expect(getChangedTexts(['nai\u0308ve x'], ['naive x'])).toEqual({
    left: ['i\u0308'],
    right: ['i'],
  })
})

test('cjk characters are compared one by one', () => {
  expect(getChangedTexts(['the 你好世界 text'], ['the 你好地球 text'])).toEqual({
    left: ['世界'],
    right: ['地球'],
  })
})

test('changes on multiple lines', () => {
  const linesA = ['const a = 1', 'const b = 2']
  const linesB = ['const a = 10', 'const c = 2']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [{ end: 7, lineIndex: 1, start: 6 }],
    rightRanges: [
      { end: 12, lineIndex: 0, start: 11 },
      { end: 7, lineIndex: 1, start: 6 },
    ],
  })
})

test('change spanning a line break is split per line', () => {
  const linesA = ['a = 1']
  const linesB = ['a = 2', 'b = 3']
  expect(ComputeInnerChanges.computeInnerChanges(linesA, linesB)).toEqual({
    leftRanges: [{ end: 5, lineIndex: 0, start: 4 }],
    rightRanges: [
      { end: 5, lineIndex: 0, start: 4 },
      { end: 5, lineIndex: 1, start: 0 },
    ],
  })
})

test('whitespace change', () => {
  expect(getChangedTexts(['  foo'], ['    foo'])).toEqual({
    left: [],
    right: ['  '],
  })
})

test('whitespace only lines', () => {
  expect(getChangedTexts(['  '], ['    '])).toEqual({
    left: [],
    right: ['  '],
  })
})

test('equal lines', () => {
  expect(ComputeInnerChanges.computeInnerChanges(['abc'], ['abc'])).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
})

test('one side empty', () => {
  expect(ComputeInnerChanges.computeInnerChanges([], ['abc'])).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
  expect(ComputeInnerChanges.computeInnerChanges([''], ['abc'])).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
})

test('large hunk with many changed words', () => {
  const linesA = Array.from({ length: 300 }, (_, index) => `  const value${index} = compute(input${index}, weight)`)
  const linesB = linesA.map((line, index) => line.replace('value', 'result').replace('weight', `factor${index % 7}`))
  const { left, right } = getChangedTexts(linesA, linesB)
  expect(left).toHaveLength(600)
  expect(right).toHaveLength(600)
  expect(left.slice(0, 2)).toEqual(['value0', 'weight'])
  expect(right.slice(0, 2)).toEqual(['result0', 'factor0'])
})

test('long lines with a small change', () => {
  const words = Array.from({ length: 3000 }, (_, index) => `item${index}`)
  const lineA = words.join(' ')
  const lineB = words.map((word, index) => (index === 1500 ? `${word}x` : word)).join(' ')
  expect(lineA.length).toBeGreaterThan(10_000)
  const offset = lineA.indexOf(' item1501')
  expect(ComputeInnerChanges.computeInnerChanges([lineA], [lineB])).toEqual({
    leftRanges: [],
    rightRanges: [{ end: offset + 1, lineIndex: 0, start: offset }],
  })
})

test('long lines with many scattered changes', () => {
  const words = Array.from({ length: 3000 }, (_, index) => `item${index}`)
  const lineA = words.join(' ')
  const lineB = words.map((word, index) => (index % 10 === 0 ? `${word}x` : word)).join(' ')
  const { left, right } = getChangedTexts([lineA], [lineB])
  expect(left).toEqual([])
  expect(right).toHaveLength(300)
  expect(new Set(right)).toEqual(new Set(['x']))
})

test('long unrelated lines finish quickly without quadratic memory', () => {
  let seed = 3
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const randomLine = (length: number): string => Array.from({ length }, () => String.fromCodePoint(97 + Math.floor(random() * 26))).join('')
  const lineA = randomLine(15_000)
  const lineB = randomLine(15_000)
  const heapBefore = getHeapUsed()
  const start = performance.now()
  expect(ComputeInnerChanges.computeInnerChanges([lineA], [lineB])).toEqual({
    leftRanges: [],
    rightRanges: [],
  })
  const duration = performance.now() - start
  const heapGrowth = getHeapUsed() - heapBefore
  // a full 15,000 x 15,000 matrix would need gigabytes
  expect(heapGrowth).toBeLessThan(100_000_000)
  expect(duration).toBeLessThan(10_000)
})

test('long lines differing in one character in the middle', () => {
  const prefix = 'x'.repeat(20_000)
  expect(ComputeInnerChanges.computeInnerChanges([`${prefix}A${prefix}`], [`${prefix}B${prefix}`])).toEqual({
    leftRanges: [{ end: 20_001, lineIndex: 0, start: 20_000 }],
    rightRanges: [{ end: 20_001, lineIndex: 0, start: 20_000 }],
  })
})
