import * as Assert from '../Assert/Assert.ts'

/**
 * Returns `true` when the two documents differ, but only in leading or
 * trailing whitespace of their lines. Then a diff with `ignoreTrimWhitespace`
 * has no changes, and the diff view can offer to show whitespace differences.
 */
export const hasOnlyWhitespaceChanges = (linesLeft: readonly string[], linesRight: readonly string[]): boolean => {
  Assert.array(linesLeft)
  Assert.array(linesRight)
  if (linesLeft.length !== linesRight.length) {
    return false
  }
  let hasWhitespaceChange = false
  for (let index = 0; index < linesLeft.length; index++) {
    const lineLeft = linesLeft[index]
    const lineRight = linesRight[index]
    if (lineLeft === lineRight) {
      continue
    }
    if (lineLeft.trim() !== lineRight.trim()) {
      return false
    }
    hasWhitespaceChange = true
  }
  return hasWhitespaceChange
}
