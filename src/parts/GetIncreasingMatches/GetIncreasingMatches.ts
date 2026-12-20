export interface Match {
  leftIndex: number
  rightIndex: number
}

// Returns the longest subsequence of matches whose left indexes increase along with their right indexes.
// Matches must be ordered by rightIndex. Lines left out of the result are not aligned, so they become changes.
// Without this, a block that moved (its matches point back up the left side) would produce crossing alignments.
export const getIncreasingMatches = (matches: readonly Match[]): Match[] => {
  // tails[length - 1] is the index of the match that ends the best increasing run of that length, with the smallest leftIndex.
  const tails: number[] = []
  const previous: number[] = []
  for (let index = 0; index < matches.length; index++) {
    const { leftIndex } = matches[index]
    let low = 0
    let high = tails.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (matches[tails[middle]].leftIndex < leftIndex) {
        low = middle + 1
      } else {
        high = middle
      }
    }
    previous[index] = low > 0 ? tails[low - 1] : -1
    tails[low] = index
  }
  const result: Match[] = []
  let current = tails.length > 0 ? tails[tails.length - 1] : -1
  while (current !== -1) {
    result.push(matches[current])
    current = previous[current]
  }
  return result.reverse()
}
