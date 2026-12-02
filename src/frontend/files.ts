import { dirname, normalize } from 'node:path'
import type ts from 'typescript'

export type SourceFiles = Pick<ts.System,
  'fileExists' | 'readFile' | 'directoryExists' | 'realpath' | 'getCurrentDirectory' | 'useCaseSensitiveFileNames'>

export function canonicalPath(path: string, caseSensitive: boolean): string {
  const normalized = normalize(path)
  return caseSensitive ? normalized : normalized.toLowerCase()
}

export function projectFiles(input: ReadonlyMap<string, string>, currentDirectory: string): SourceFiles {
  const files = new Map([...input].map(([path, source]) => [normalize(path), source]))
  const directories = new Set<string>()
  for (const path of files.keys()) {
    let folder = dirname(path)
    while (!directories.has(folder)) {
      directories.add(folder)
      folder = dirname(folder)
    }
  }
  return {
    fileExists: (path) => files.has(normalize(path)),
    readFile: (path) => files.get(normalize(path)),
    directoryExists: (path) => directories.has(normalize(path)),
    realpath: normalize,
    getCurrentDirectory: () => currentDirectory,
    useCaseSensitiveFileNames: true,
  }
}
