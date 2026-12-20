import { expect, test } from '@jest/globals'
import * as GetIncreasingMatches from '../src/parts/GetIncreasingMatches/GetIncreasingMatches.ts'

test('keeps all matches when they are already increasing', () => {
  const matches = [
    { leftIndex: 0, rightIndex: 0 },
    { leftIndex: 2, rightIndex: 1 },
    { leftIndex: 5, rightIndex: 4 },
  ]
  expect(GetIncreasingMatches.getIncreasingMatches(matches)).toEqual(matches)
})

test('keeps the longest increasing run when a block points back up the left side', () => {
  const matches = [
    { leftIndex: 7, rightIndex: 0 },
    { leftIndex: 8, rightIndex: 1 },
    { leftIndex: 9, rightIndex: 2 },
    { leftIndex: 0, rightIndex: 3 },
    { leftIndex: 1, rightIndex: 4 },
  ]
  expect(GetIncreasingMatches.getIncreasingMatches(matches)).toEqual([
    { leftIndex: 7, rightIndex: 0 },
    { leftIndex: 8, rightIndex: 1 },
    { leftIndex: 9, rightIndex: 2 },
  ])
})

test('returns an empty list for no matches', () => {
  expect(GetIncreasingMatches.getIncreasingMatches([])).toEqual([])
})
