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
