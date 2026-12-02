import type { SourceMapping, SourcePosition } from './diagnostic.js'

const marker = '; type-ahk-source-map v1'

export function appendSourceMap(code: string, sourceMap: readonly SourceMapping[]): string {
  const entries = sourceMap.map(({ generatedLine, file, line, column }) =>
    `; ${generatedLine}\t${JSON.stringify([file, line, column])}`)
  return code + ['\n' + marker, ...entries, ''].join('\n')
}

export function findSourcePosition(code: string, generatedLine: number): SourcePosition | undefined {
  const lines = code.split(/\r?\n/)
  const start = lines.lastIndexOf(marker)
  if (start < 0) throw new Error('The script has no type-ahk source map.')
  const prefix = `; ${generatedLine}\t`
  const mapping = lines.slice(start + 1).find((line) => line.startsWith(prefix))
  if (!mapping) return
  const position: unknown = JSON.parse(mapping.slice(prefix.length))
  if (!Array.isArray(position) || position.length !== 3) throw new Error('Invalid type-ahk source mapping.')
  const [file, line, column] = position
  if (typeof file !== 'string' || typeof line !== 'number' || typeof column !== 'number' ||
      !Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(column) || column < 1) {
    throw new Error('Invalid type-ahk source mapping.')
  }
  return { file, line, column }
}
