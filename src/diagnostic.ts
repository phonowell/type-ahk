export interface Diagnostic {
  code: string
  message: string
  file?: string
  line?: number
  column?: number
}

export class CompileError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message)
  }
}
