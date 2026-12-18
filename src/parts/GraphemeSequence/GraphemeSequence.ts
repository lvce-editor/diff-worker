import * as CharacterCategory from '../CharacterCategory/CharacterCategory.ts'

/**
 * The lines of one side of a hunk, split into grapheme clusters and joined
 * with a line break element between consecutive lines.
 */
export interface GraphemeSequence {
  readonly categories: Uint8Array
  readonly ids: Int32Array
  readonly length: number
  readonly lineIndices: Int32Array
  /** UTF-16 length of each grapheme, 0 for line breaks */
  readonly lengths: Int32Array
  /** UTF-16 offset of each grapheme within its line */
  readonly offsets: Int32Array
}

export const lineBreakId = -1

interface GraphemeSegmenter {
  readonly segment: (text: string) => Iterable<{ readonly segment: string }>
}

let segmenter: GraphemeSegmenter | undefined

const fallbackSegmenter: GraphemeSegmenter = {
  segment(text) {
    return Array.from(text, (segment) => ({ segment }))
  },
}

const getSegmenter = (): GraphemeSegmenter => {
  if (!segmenter) {
    segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : fallbackSegmenter
  }
  return segmenter
}

const getId = (idMap: Map<string, number>, grapheme: string): number => {
  let id = idMap.get(grapheme)
  if (id === undefined) {
    id = idMap.size
    idMap.set(grapheme, id)
  }
  return id
}

export const create = (lines: readonly string[], idMap: Map<string, number>): GraphemeSequence => {
  const graphemeSegmenter = getSegmenter()
  const ids: number[] = []
  const categories: number[] = []
  const lineIndices: number[] = []
  const offsets: number[] = []
  const lengths: number[] = []
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    if (lineIndex > 0) {
      ids.push(lineBreakId)
      categories.push(CharacterCategory.LineBreak)
      lineIndices.push(lineIndex - 1)
      offsets.push(lines[lineIndex - 1].length)
      lengths.push(0)
    }
    let offset = 0
    for (const { segment } of graphemeSegmenter.segment(lines[lineIndex])) {
      ids.push(getId(idMap, segment))
      categories.push(CharacterCategory.getCategory(segment))
      lineIndices.push(lineIndex)
      offsets.push(offset)
      lengths.push(segment.length)
      offset += segment.length
    }
  }
  return {
    categories: Uint8Array.from(categories),
    ids: Int32Array.from(ids),
    length: ids.length,
    lineIndices: Int32Array.from(lineIndices),
    lengths: Int32Array.from(lengths),
    offsets: Int32Array.from(offsets),
  }
}

export const getCategoryAt = (sequence: GraphemeSequence, index: number): number => {
  if (index < 0 || index >= sequence.length) {
    return CharacterCategory.End
  }
  return sequence.categories[index]
}

export const isWordAt = (sequence: GraphemeSequence, index: number): boolean => {
  return getCategoryAt(sequence, index) === CharacterCategory.Word
}

export const isWhitespaceAt = (sequence: GraphemeSequence, index: number): boolean => {
  const category = sequence.categories[index]
  return category === CharacterCategory.Space || category === CharacterCategory.LineBreak
}

export const countNonWhitespace = (sequence: GraphemeSequence, start: number, end: number): number => {
  let count = 0
  for (let index = start; index < end; index++) {
    if (!isWhitespaceAt(sequence, index)) {
      count++
    }
  }
  return count
}
