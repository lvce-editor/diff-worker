import { expect, test } from '@jest/globals'
import type { InlineDiffItem } from '../src/parts/InlineDiffItem/InlineDiffItem.ts'
import * as CommandMap from '../src/parts/CommandMap/CommandMap.ts'
import * as Diff from '../src/parts/Diff/Diff.ts'
import * as DiffInline from '../src/parts/DiffInline/DiffInline.ts'
import * as DiffType from '../src/parts/DiffType/DiffType.ts'
import * as HasOnlyWhitespaceChanges from '../src/parts/HasOnlyWhitespaceChanges/HasOnlyWhitespaceChanges.ts'

interface Hunk {
  readonly items: readonly InlineDiffItem[]
}

/**
 * Groups consecutive changed items into hunks.
 */
const getHunks = (items: readonly InlineDiffItem[]): readonly Hunk[] => {
  const hunks: Hunk[] = []
  let current: InlineDiffItem[] = []
  for (const item of items) {
    if (item.type === DiffType.None) {
      if (current.length > 0) {
        hunks.push({ items: current })
        current = []
      }
      continue
    }
    current.push(item)
  }
  if (current.length > 0) {
    hunks.push({ items: current })
  }
  return hunks
}

const indentationBefore = ['function add(a, b) {', 'return a + b', '}']
const indentationAfter = ['function add(a, b) {', '  return a + b', '}']

const trailingBefore = ['const a = 1', 'const b = 2', 'const c = 3']
const trailingAfter = ['const a = 1', 'const b = 2  ', 'const c = 3']

test('indentation-only change: no hunks with ignoreTrimWhitespace on', () => {
  const items = DiffInline.diffInline(indentationBefore, indentationAfter, { ignoreTrimWhitespace: true })
  expect(getHunks(items)).toEqual([])
  expect(items).toEqual([
    { leftIndex: 0, rightIndex: 0, type: DiffType.None },
    { leftIndex: 1, rightIndex: 1, type: DiffType.None },
    { leftIndex: 2, rightIndex: 2, type: DiffType.None },
  ])
  expect(Diff.diff(indentationBefore, indentationAfter, { ignoreTrimWhitespace: true })).toEqual({
    changesLeft: [],
    changesRight: [],
  })
})

test('indentation-only change: one hunk with ignoreTrimWhitespace off', () => {
  const items = DiffInline.diffInline(indentationBefore, indentationAfter, { ignoreTrimWhitespace: false })
  expect(getHunks(items)).toEqual([
    {
      items: [
        { leftIndex: 1, rightIndex: 1, type: DiffType.Deletion },
        { leftIndex: 1, rightIndex: 1, type: DiffType.Insertion },
      ],
    },
  ])
  expect(Diff.diff(indentationBefore, indentationAfter, { ignoreTrimWhitespace: false })).toEqual({
    changesLeft: [{ index: 1, type: DiffType.Deletion }],
    changesRight: [{ index: 1, type: DiffType.Insertion }],
  })
})

test('trailing-space-only change: no hunks with ignoreTrimWhitespace on', () => {
  const items = DiffInline.diffInline(trailingBefore, trailingAfter, { ignoreTrimWhitespace: true })
  expect(getHunks(items)).toEqual([])
  expect(Diff.diff(trailingBefore, trailingAfter, { ignoreTrimWhitespace: true })).toEqual({
    changesLeft: [],
    changesRight: [],
  })
})

test('trailing-space-only change: one hunk with ignoreTrimWhitespace off', () => {
  const items = DiffInline.diffInline(trailingBefore, trailingAfter, { ignoreTrimWhitespace: false })
  expect(getHunks(items)).toEqual([
    {
      items: [
        { leftIndex: 1, rightIndex: 1, type: DiffType.Deletion },
        { leftIndex: 1, rightIndex: 1, type: DiffType.Insertion },
      ],
    },
  ])
  expect(Diff.diff(trailingBefore, trailingAfter, { ignoreTrimWhitespace: false })).toEqual({
    changesLeft: [{ index: 1, type: DiffType.Deletion }],
    changesRight: [{ index: 1, type: DiffType.Insertion }],
  })
})

test('tab indentation and leading/trailing whitespace together are ignored', () => {
  const before = ['if (x) {', 'run()', '}']
  const after = ['if (x) {', '\trun() \t', '}']
  expect(getHunks(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: true }))).toEqual([])
  expect(getHunks(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: false }))).toHaveLength(1)
})

test('whitespace change and real change on different lines: only the real change', () => {
  const before = ['function greet(name) {', 'const greeting = "Hello"', 'return greeting + name', '}']
  const after = ['function greet(name) {', '    const greeting = "Hello"', 'return greeting + ", " + name', '}']
  const items = DiffInline.diffInline(before, after, { ignoreTrimWhitespace: true })
  expect(getHunks(items)).toEqual([
    {
      items: [
        { leftIndex: 2, rightIndex: 2, type: DiffType.Deletion },
        { leftIndex: 2, rightIndex: 2, type: DiffType.Insertion },
      ],
    },
  ])
  // unchanged rows still refer to the original lines on both sides
  expect(items[1]).toEqual({ leftIndex: 1, rightIndex: 1, type: DiffType.None })
  expect(before[items[1].leftIndex]).toBe('const greeting = "Hello"')
  expect(after[items[1].rightIndex]).toBe('    const greeting = "Hello"')
  expect(Diff.diff(before, after, { ignoreTrimWhitespace: true })).toEqual({
    changesLeft: [{ index: 2, type: DiffType.Deletion }],
    changesRight: [{ index: 2, type: DiffType.Insertion }],
  })
})

test('whitespace change and real change on different lines: both change with ignoreTrimWhitespace off', () => {
  const before = ['function greet(name) {', 'const greeting = "Hello"', 'return greeting + name', '}']
  const after = ['function greet(name) {', '    const greeting = "Hello"', 'return greeting + ", " + name', '}']
  const items = DiffInline.diffInline(before, after, { ignoreTrimWhitespace: false })
  expect(getHunks(items)).toEqual([
    {
      items: [
        { leftIndex: 1, rightIndex: 1, type: DiffType.Deletion },
        { leftIndex: 1, rightIndex: 1, type: DiffType.Insertion },
        { leftIndex: 2, rightIndex: 2, type: DiffType.Deletion },
        { leftIndex: 2, rightIndex: 2, type: DiffType.Insertion },
      ],
    },
  ])
})

test('re-indented block with an inserted line keeps the original line indices', () => {
  const before = ['a', 'b', 'c']
  const after = ['  a', '  x', '  b', '  c']
  expect(DiffInline.diffInline(before, after)).toEqual([
    { leftIndex: 0, rightIndex: 0, type: DiffType.None },
    { leftIndex: -1, rightIndex: 1, type: DiffType.Insertion },
    { leftIndex: 1, rightIndex: 2, type: DiffType.None },
    { leftIndex: 2, rightIndex: 3, type: DiffType.None },
  ])
})

test('whitespace inside a line is not ignored', () => {
  const before = ['const a = 1']
  const after = ['const  a = 1']
  expect(getHunks(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: true }))).toHaveLength(1)
})

test('inserted blank line is still a change', () => {
  const before = ['a', 'b']
  const after = ['a', '   ', 'b']
  expect(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: true })).toEqual([
    { leftIndex: 0, rightIndex: 0, type: DiffType.None },
    { leftIndex: -1, rightIndex: 1, type: DiffType.Insertion },
    { leftIndex: 1, rightIndex: 2, type: DiffType.None },
  ])
})

test('ignoreTrimWhitespace defaults to true', () => {
  expect(getHunks(DiffInline.diffInline(indentationBefore, indentationAfter))).toEqual([])
  expect(getHunks(DiffInline.diffInline(indentationBefore, indentationAfter, {}))).toEqual([])
  expect(Diff.diff(trailingBefore, trailingAfter)).toEqual({
    changesLeft: [],
    changesRight: [],
  })
})

test('commands accept the options argument', () => {
  expect(getHunks(CommandMap.commandMap['Diff.diffInline'](indentationBefore, indentationAfter, { ignoreTrimWhitespace: false }))).toHaveLength(1)
  expect(CommandMap.commandMap['Diff.diff'](indentationBefore, indentationAfter, { ignoreTrimWhitespace: false })).toEqual({
    changesLeft: [{ index: 1, type: DiffType.Deletion }],
    changesRight: [{ index: 1, type: DiffType.Insertion }],
  })
})

test('onlyWhitespaceChanges: indentation-only change', () => {
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(indentationBefore, indentationAfter)).toBe(true)
})

test('onlyWhitespaceChanges: trailing-space-only change', () => {
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(trailingBefore, trailingAfter)).toBe(true)
})

test('onlyWhitespaceChanges: identical documents', () => {
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(['a', 'b'], ['a', 'b'])).toBe(false)
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges([], [])).toBe(false)
})

test('onlyWhitespaceChanges: whitespace change together with a real change', () => {
  const before = ['function greet(name) {', 'const greeting = "Hello"', 'return greeting + name', '}']
  const after = ['function greet(name) {', '    const greeting = "Hello"', 'return greeting + ", " + name', '}']
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(before, after)).toBe(false)
})

test('onlyWhitespaceChanges: inserted blank line is not a whitespace-only change', () => {
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(['a', 'b'], ['a', '', 'b'])).toBe(false)
})

test('onlyWhitespaceChanges: whitespace inside a line is not a whitespace-only change', () => {
  expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(['const a = 1'], ['const  a = 1'])).toBe(false)
})

test('onlyWhitespaceChanges command', () => {
  expect(CommandMap.commandMap['Diff.hasOnlyWhitespaceChanges'](indentationBefore, indentationAfter)).toBe(true)
  expect(CommandMap.commandMap['Diff.hasOnlyWhitespaceChanges'](['a'], ['b'])).toBe(false)
})

test('onlyWhitespaceChanges matches an empty diff with ignoreTrimWhitespace', () => {
  const cases: ReadonlyArray<readonly [readonly string[], readonly string[]]> = [
    [indentationBefore, indentationAfter],
    [trailingBefore, trailingAfter],
    [
      ['x', ' y'],
      ['x\t', 'y '],
    ],
  ]
  for (const [before, after] of cases) {
    expect(HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges(before, after)).toBe(true)
    expect(getHunks(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: true }))).toEqual([])
    expect(getHunks(DiffInline.diffInline(before, after, { ignoreTrimWhitespace: false })).length).toBeGreaterThan(0)
  }
})
