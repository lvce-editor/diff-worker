import { expect, test } from '@jest/globals'
import * as CommandMap from '../src/parts/CommandMap/CommandMap.ts'

test('commandMap', () => {
  expect(typeof CommandMap).toBe('object')
})

test('computeInnerChanges command', () => {
  expect(CommandMap.commandMap['Diff.computeInnerChanges'](['weight + 5'], ['weight * 2 + 5'])).toEqual({
    leftRanges: [],
    rightRanges: [{ end: 10, lineIndex: 0, start: 6 }],
  })
})

test('computeLineDiff command', () => {
  expect(CommandMap.commandMap['Diff.computeLineDiff'](['a', 'c'], ['a', 'b', 'c'])).toEqual([
    { modifiedEnd: 2, modifiedStart: 1, originalEnd: 1, originalStart: 1 },
  ])
})
