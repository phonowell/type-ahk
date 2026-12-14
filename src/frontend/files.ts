import { basename, dirname, normalize, sep } from 'node:path'
import ts from 'typescript'

export type SourceFiles = Pick<ts.System,
  'fileExists' | 'readFile' | 'readDirectory' | 'directoryExists' | 'realpath' | 'getCurrentDirectory' | 'useCaseSensitiveFileNames'>

interface DirectoryEntries {
  files: string[]
  directories: string[]
}

// TypeScript's own glob matcher is shared by its disk host and our virtual host.
const { matchFiles } = ts as typeof ts & {
  matchFiles(root: string, extensions: readonly string[] | undefined, excludes: readonly string[] | undefined,
    includes: readonly string[] | undefined, caseSensitive: boolean, currentDirectory: string,
    depth: number | undefined, entries: (path: string) => DirectoryEntries, realpath: (path: string) => string): string[]
}

export function slash(path: string): string {
  return path.split(sep).join('/')
}

export function canonicalPath(path: string, caseSensitive: boolean): string {
  const normalized = normalize(path)
  return caseSensitive ? normalized : normalized.toLowerCase()
}

export function projectFiles(
  input: ReadonlyMap<string, string>, currentDirectory: string, links?: ReadonlyMap<string, string>,
): SourceFiles {
  const files = new Map([...input].map(([path, source]) => [normalize(path), source]))
  const realpath = (path: string): string => {
    const normalized = normalize(path)
    return links?.get(normalized) ?? normalized
  }
  const directories = new Map<string, DirectoryEntries>()
  const addDirectory = (path: string): DirectoryEntries => {
    const existing = directories.get(path)
    if (existing) return existing
    const entries: DirectoryEntries = { files: [], directories: [] }
    directories.set(path, entries)
    const parent = dirname(path)
    if (parent !== path) addDirectory(parent).directories.push(basename(path))
    return entries
  }
  for (const path of files.keys()) {
    addDirectory(dirname(path)).files.push(basename(path))
  }
  for (const path of links?.keys() ?? []) {
    addDirectory(dirname(path)).files.push(basename(path))
  }
  const empty: DirectoryEntries = { files: [], directories: [] }
  return {
    fileExists: (path) => files.has(realpath(path)),
    readFile: (path) => files.get(realpath(path)),
    readDirectory: (path, extensions, excludes, includes, depth) => matchFiles(
      path, extensions, excludes, includes, true, currentDirectory, depth,
      (folder) => directories.get(normalize(folder)) ?? empty, normalize,
    ),
    directoryExists: (path) => directories.has(normalize(path)),
    realpath,
    getCurrentDirectory: () => currentDirectory,
    useCaseSensitiveFileNames: true,
  }
}
