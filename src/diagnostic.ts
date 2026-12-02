export interface Diagnostic {
  code: string
  message: string
  file?: string
  line?: number
  column?: number
}

export interface SourcePosition {
  file: string
  line: number
  column: number
}

export interface SourceMapping extends SourcePosition {
  generatedLine: number
}

export class CompileError extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message)
  }
}
