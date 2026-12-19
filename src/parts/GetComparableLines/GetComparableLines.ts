const trimLine = (line: string): string => {
  return line.trim()
}

/**
 * Returns the lines used for comparing. Indices match the original lines, so
 * diff results computed on them refer to the original lines.
 */
export const getComparableLines = (lines: readonly string[], ignoreTrimWhitespace: boolean): readonly string[] => {
  if (!ignoreTrimWhitespace) {
    return lines
  }
  return lines.map(trimLine)
}
