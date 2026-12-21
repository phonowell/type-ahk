import { join, normalize } from 'node:path'
import ts from 'typescript'
import type { CompilerSession } from './check.js'
import { projectPaths } from './config.js'
import { projectFiles } from './files.js'
import { withUnicodeIdentifiers } from './unicode-identifiers.js'
import { withJsonModules } from './json-modules.js'
import { compilerOptions } from './program.js'

export function virtualEnvironment(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string, links?: ReadonlyMap<string, string>, configPath?: string,
) {
  const files = projectFiles(input, root, links)
  const config = projectPaths(entry, files, configPath)
  const options = compilerOptions(nativeDeclarations, config.paths)
  const host = {
    fileExists: files.fileExists,
    readFile: files.readFile,
    directoryExists: files.directoryExists,
    getCurrentDirectory: files.getCurrentDirectory,
    ...(files.realpath && { realpath: files.realpath }),
    getDefaultLibFileName: (options: ts.CompilerOptions) => join(libraryDirectory, ts.getDefaultLibFileName(options)),
    getNewLine: () => '\n',
    useCaseSensitiveFileNames: () => files.useCaseSensitiveFileNames,
  }
  return { files, options, host, configErrors: config.errors, moduleFiles: config.moduleFiles }
}

export function virtualProgram(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string, links?: ReadonlyMap<string, string>, configPath?: string,
): CompilerSession {
  const { files, options, host, configErrors, moduleFiles } =
    virtualEnvironment(entry, root, input, libraryDirectory, nativeDeclarations, links, configPath)
  const compilerHost = withJsonModules(withUnicodeIdentifiers({
    ...host,
    getCanonicalFileName: normalize,
    getDefaultLibLocation: () => libraryDirectory,
    getSourceFile(file, languageVersion) {
      const source = files.readFile(file)
      return source === undefined ? undefined : ts.createSourceFile(file, source, languageVersion, true)
    },
    writeFile() {
      throw new Error('The virtual compiler cannot write files.')
    },
  }))
  return { program: ts.createProgram([entry], options, compilerHost), host: compilerHost, files, nativeDeclarations, configErrors, moduleFiles }
}
