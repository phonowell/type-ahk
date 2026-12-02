import { dirname, resolve, sep } from 'node:path'
import ts from 'typescript'
import type { SourceFiles } from './files.js'

interface ProjectPaths {
  paths?: Record<string, string[]>
  errors: readonly ts.Diagnostic[]
}

export function projectPaths(entry: string, files: SourceFiles, project?: string): ProjectPaths {
  const path = project
    ? resolve(files.getCurrentDirectory(), project)
    : ts.findConfigFile(dirname(entry), files.fileExists)
  if (!path) return { errors: [] }

  const errors: ts.Diagnostic[] = []
  const config = ts.getParsedCommandLineOfConfigFile(path.split(sep).join('/'), undefined, {
    ...files,
    readDirectory: () => [],
    onUnRecoverableConfigFileDiagnostic: (error) => errors.push(error),
  })
  if (!config) return { errors }
  errors.push(...config.errors.filter(({ code }) => code !== 18002 && code !== 18003))
  const { paths, pathsBasePath, baseUrl } = config.options
  if (!paths || errors.length) return { errors }
  if (Object.values(paths).some((values) => !Array.isArray(values) ||
      values.some((value) => typeof value !== 'string'))) {
    const host: ts.CompilerHost = {
      ...files,
      getCanonicalFileName: (name) => files.useCaseSensitiveFileNames ? name : name.toLowerCase(),
      getDefaultLibFileName: () => '',
      getNewLine: () => '\n',
      useCaseSensitiveFileNames: () => files.useCaseSensitiveFileNames,
      getSourceFile: () => undefined,
      writeFile: () => {},
    }
    const configFile = config.options.configFile as ts.TsConfigSourceFile | undefined
    const diagnostics = ts.createProgram([], {
      paths, noLib: true, types: [],
      ...(configFile ? { configFile } : {}),
    }, host).getOptionsDiagnostics()
    return { errors: diagnostics.map((diagnostic) =>
      diagnostic.file || !configFile ? diagnostic : { ...diagnostic, file: configFile }) }
  }

  const base = baseUrl ?? (typeof pathsBasePath === 'string' ? pathsBasePath : dirname(path))
  return { paths: Object.fromEntries(Object.entries(paths).map(([key, values]) =>
    [key, values.map((value) => resolve(base, value))])), errors }
}

export function matchesAlias(paths: ts.CompilerOptions['paths'], specifier: string): boolean {
  return Object.keys(paths ?? {}).some((pattern) => {
    const wildcard = pattern.indexOf('*')
    if (wildcard === -1) return pattern === specifier
    return specifier.length >= pattern.length - 1 &&
      specifier.startsWith(pattern.slice(0, wildcard)) && specifier.endsWith(pattern.slice(wildcard + 1))
  })
}
