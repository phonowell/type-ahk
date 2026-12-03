import { dirname, isAbsolute, normalize, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import type { CompileOptions } from './index.js'
import { compileFromFiles } from './index.js'
import type { SourceFiles } from './frontend/files.js'

function outside(path: string): boolean {
  return isAbsolute(path) || path === '..' || path.startsWith('..' + sep)
}

export function capturePreviewProject(options: Pick<CompileOptions, 'entry' | 'project'>) {
  const sys = ts.sys
  const typeScriptPackage = dirname(dirname(ts.getDefaultLibFilePath({})))
  const nativeDeclarations = fileURLToPath(new URL('../types/ahk.d.ts', import.meta.url))
  const ownTypes = sys.realpath?.(nativeDeclarations) ?? nativeDeclarations
  const entry = sys.realpath?.(resolve(options.entry)) ?? resolve(options.entry)
  const project = options.project && (sys.realpath?.(resolve(options.project)) ?? resolve(options.project))
  const sources = new Map<string, string>()
  const aliases = new Map<string, string>()
  const record = (file: string): string | undefined => {
    const content = sys.readFile(file)
    const path = normalize(file)
    if (content !== undefined && /\.(ts|json|ahk)$/.test(path) &&
        path !== nativeDeclarations && path !== ownTypes && outside(relative(typeScriptPackage, path))) {
      sources.set(path, content)
    }
    return content
  }
  const files: SourceFiles = {
    ...sys,
    readFile: record,
    fileExists(path) {
      if (!sys.fileExists(path)) return false
      if (path.endsWith('.ahk')) record(sys.realpath?.(path) ?? path)
      return true
    },
    realpath(path) {
      const canonical = sys.realpath?.(path) ?? path
      if (normalize(path) !== normalize(canonical) && /\.(ts|json|ahk)$/.test(path)) {
        aliases.set(normalize(path), normalize(canonical))
      }
      return canonical
    },
  }
  const result = compileFromFiles({ entry, ...(project && { project }) }, files)
  if (!result.ok) return result
  const links = [...aliases].filter(([, target]) => sources.has(target))
  for (const [name] of links) sources.delete(name)
  let root = dirname(entry)
  for (const path of [...sources.keys(), ...links.map(([name]) => name), ...(project ? [project] : [])]) {
    while (outside(relative(root, path))) {
      const parent = dirname(root)
      if (parent === root) throw new Error('An offline project must use files on the same volume.')
      root = parent
    }
  }
  const key = (path: string) => relative(root, path).split(sep).join('/')
  return {
    ok: true as const,
    snapshot: {
      entry: key(entry),
      ...(project && { config: key(project) }),
      files: Object.fromEntries([...sources].map(([path, content]) => [key(path), content])),
      links: Object.fromEntries(links.map(([alias, target]) => [key(alias), key(target)])),
    },
  }
}
