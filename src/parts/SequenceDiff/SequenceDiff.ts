/**
 * A changed region between two sequences. Offsets are element indices,
 * `start` is inclusive and `end` is exclusive.
 */
export interface SequenceDiff {
  readonly end1: number
  readonly end2: number
  readonly start1: number
  readonly start2: number
}
