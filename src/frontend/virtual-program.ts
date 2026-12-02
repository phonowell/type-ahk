import { join, normalize } from 'node:path'
import ts from 'typescript'
import type { CompilerSession } from '../compiler.js'
import { projectPaths } from './config.js'
import { projectFiles } from './files.js'
import { withJsonModules } from './json-modules.js'
import { compilerOptions } from './program.js'

export function virtualEnvironment(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string,
) {
  const files = projectFiles(input, root)
  const config = projectPaths(entry, files)
  const options = compilerOptions(nativeDeclarations, config.paths)
  const host = {
    fileExists: files.fileExists,
    readFile: files.readFile,
    directoryExists: files.directoryExists,
    getCurrentDirectory: files.getCurrentDirectory,
    getDefaultLibFileName: (options: ts.CompilerOptions) => join(libraryDirectory, ts.getDefaultLibFileName(options)),
    getNewLine: () => '\n',
    useCaseSensitiveFileNames: () => files.useCaseSensitiveFileNames,
  }
  return { files, options, host, configErrors: config.errors, moduleFiles: config.moduleFiles }
}

export function virtualProgram(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string,
): CompilerSession {
  const { files, options, host, configErrors, moduleFiles } =
    virtualEnvironment(entry, root, input, libraryDirectory, nativeDeclarations)
  const compilerHost = withJsonModules({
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
  })
  return { program: ts.createProgram([entry], options, compilerHost), host: compilerHost, files, nativeDeclarations, configErrors, moduleFiles }
}
