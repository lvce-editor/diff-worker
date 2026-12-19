import * as ComputeInnerChanges from '../ComputeInnerChanges/ComputeInnerChanges.ts'
import * as Diff from '../Diff/Diff.ts'
import * as DiffInline from '../DiffInline/DiffInline.ts'
import { handleMessagePort } from '../HandleMessagePort/HandleMessagePort.ts'
import * as HasOnlyWhitespaceChanges from '../HasOnlyWhitespaceChanges/HasOnlyWhitespaceChanges.ts'

export const commandMap = {
  'Diff.computeInnerChanges': ComputeInnerChanges.computeInnerChanges,
  'Diff.diff': Diff.diff,
  'Diff.diffInline': DiffInline.diffInline,
  'Diff.handleMessagePort': handleMessagePort,
  'Diff.hasOnlyWhitespaceChanges': HasOnlyWhitespaceChanges.hasOnlyWhitespaceChanges,
}
