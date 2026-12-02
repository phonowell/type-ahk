import { join, normalize } from 'node:path'
import ts from 'typescript'
import type { CompilerSession } from '../compiler.js'
import { projectPaths } from './config.js'
import { projectFiles } from './files.js'
import { compilerOptions } from './program.js'

export function virtualProgram(
  entry: string, root: string, input: ReadonlyMap<string, string>,
  libraryDirectory: string, nativeDeclarations: string,
): CompilerSession {
  const files = projectFiles(input, root)
  const config = projectPaths(entry, files)
  const options = compilerOptions(nativeDeclarations, config.paths)
  const host: ts.CompilerHost = {
    fileExists: files.fileExists,
    readFile: files.readFile,
    directoryExists: files.directoryExists,
    getCurrentDirectory: files.getCurrentDirectory,
    getCanonicalFileName: normalize,
    getDefaultLibFileName: (options) => join(libraryDirectory, ts.getDefaultLibFileName(options)),
    getDefaultLibLocation: () => libraryDirectory,
    getNewLine: () => '\n',
    useCaseSensitiveFileNames: () => files.useCaseSensitiveFileNames,
    getSourceFile(file, languageVersion) {
      const source = files.readFile(file)
      return source === undefined ? undefined : ts.createSourceFile(file, source, languageVersion, true)
    },
    writeFile() {
      throw new Error('The virtual compiler cannot write files.')
    },
  }
  return { program: ts.createProgram([entry], options, host), files, nativeDeclarations, configErrors: config.errors }
}
