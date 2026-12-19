export interface DiffOptions {
  /**
   * Compare lines with leading and trailing whitespace removed, like VS Code's
   * `diffEditor.ignoreTrimWhitespace`. The result still refers to the original
   * lines. Defaults to `true`.
   */
  readonly ignoreTrimWhitespace?: boolean
}

export const defaultIgnoreTrimWhitespace = true

export const getIgnoreTrimWhitespace = (options: DiffOptions | undefined): boolean => {
  const value = options?.ignoreTrimWhitespace
  if (typeof value === 'boolean') {
    return value
  }
  return defaultIgnoreTrimWhitespace
}
