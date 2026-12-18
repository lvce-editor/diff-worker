export const Word = 0
export const Space = 1
export const Other = 2
export const LineBreak = 3
export const End = 4

const wordStartRegex = /^[\p{L}\p{N}_]/u
// Han, Hiragana and Katakana text is not separated by spaces,
// so each of these graphemes is treated as its own token instead of
// extending a change over a whole run of text.
const ideographicRegex = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
const spaceRegex = /^\s/u

export const getCategory = (grapheme: string): number => {
  if (spaceRegex.test(grapheme)) {
    return Space
  }
  if (wordStartRegex.test(grapheme) && !ideographicRegex.test(grapheme)) {
    return Word
  }
  return Other
}
