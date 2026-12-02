import { basename, dirname, normalize } from 'node:path'
import ts from 'typescript'

export type SourceFiles = Pick<ts.System, 'fileExists' | 'readFile' | 'directoryExists' | 'realpath'>

export function canonicalPath(path: string): string {
  const normalized = normalize(path)
  return ts.sys.useCaseSensitiveFileNames ? normalized : normalized.toLowerCase()
}

export function projectFiles(
  input: ReadonlyMap<string, string>, libraryDirectory: string, nativeDeclarations: string,
): SourceFiles {
  const files = new Map([...input].map(([path, source]) => [canonicalPath(path), source]))
  const lib = canonicalPath(libraryDirectory)
  const declarations = canonicalPath(nativeDeclarations)
  const directories = new Set<string>()
  for (const path of [...files.keys(), declarations, libraryDirectory]) {
    let folder = canonicalPath(dirname(path))
    while (!directories.has(folder)) {
      directories.add(folder)
      folder = dirname(folder)
    }
  }
  directories.add(lib)
  const isLibrary = (path: string) => path === declarations ||
    (dirname(path) === lib && /^lib\.[\w.]+\.d\.ts$/.test(basename(path)))
  return {
    fileExists(file) {
      const path = canonicalPath(file)
      return files.has(path) || (isLibrary(path) && ts.sys.fileExists(file))
    },
    readFile(file) {
      const path = canonicalPath(file)
      return files.get(path) ?? (isLibrary(path) ? ts.sys.readFile(file) : undefined)
    },
    directoryExists: (path) => directories.has(canonicalPath(path)),
    realpath: (path) => normalize(path),
  }
}
