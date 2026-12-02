import { basename, dirname, isAbsolute, relative, sep } from 'node:path'
import type { SourceFiles } from './files.js'

const slash = (path: string) => path.split(sep).join('/')

export function wildcardFiles(replacements: readonly string[], files: SourceFiles): string[] {
  const directories = new Set(replacements.map((pattern) => {
    const prefix = pattern.slice(0, pattern.indexOf('*'))
    return prefix.endsWith(sep) ? prefix : dirname(prefix)
  }))
  return [...directories].flatMap((directory) => files.readDirectory(directory,
    ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.json'], undefined, ['**/*']))
}

export function projectSpecifiers(
  importer: string, files: readonly string[], paths: Record<string, string[]> = {},
): string[] {
  const candidates = new Set<string>()
  const aliases = Object.entries(paths)
  for (const [alias] of aliases) {
    if (!alias.includes('*')) candidates.add(alias)
  }
  const directory = dirname(importer)
  for (const file of files) {
    const spellings = [file]
    if (file.endsWith('.ts')) {
      const stem = file.slice(0, -3)
      spellings.push(stem, stem + '.js')
      if (basename(file) === 'index.ts') spellings.push(dirname(file), dirname(file) + sep)
    }
    for (const spelling of spellings) {
      const local = relative(directory, spelling)
      const trailingSlash = !!local && spelling.endsWith(sep) ? '/' : ''
      if (!isAbsolute(local)) {
        const relativePath = local === '..' || local.startsWith('..' + sep) ? slash(local) : './' + slash(local)
        candidates.add(relativePath + trailingSlash)
      }
      for (const [alias, replacements] of aliases) {
        if (!alias.includes('*')) continue
        for (const pattern of replacements) {
          const wildcard = pattern.indexOf('*')
          if (wildcard === -1) continue
          const beginning = slash(pattern.slice(0, wildcard))
          const end = slash(pattern.slice(wildcard + 1))
          const target = slash(spelling)
          if (target.length >= beginning.length + end.length && target.startsWith(beginning) && target.endsWith(end)) {
            candidates.add(alias.replace('*', () => target.slice(beginning.length, target.length - end.length)))
          }
        }
      }
    }
  }
  return [...candidates].sort()
}
