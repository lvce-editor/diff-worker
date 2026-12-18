/**
 * A changed character range within one line of a hunk.
 * `start` and `end` are UTF-16 offsets within the line, `end` is exclusive.
 */
export interface InnerChangeRange {
  readonly end: number
  /** index of the line within the lines of the hunk */
  readonly lineIndex: number
  readonly start: number
}

export interface InnerChanges {
  readonly leftRanges: readonly InnerChangeRange[]
  readonly rightRanges: readonly InnerChangeRange[]
}
