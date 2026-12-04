#!/usr/bin/env node
import { copyFileSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { compile } from './index.js'
import type { Diagnostic } from './index.js'
import { packageExe, windowsPackager } from './package-exe.js'
import { capturePreviewProject } from './preview-project.js'
import { appendSourceMap, findSourcePosition } from './source-map.js'

const usage = [
  'Usage: type-ahk <entry.ts> [-p <tsconfig.json>] [--source-map] [--native-numbers] [-o <path.ahk>]',
  '       type-ahk <entry.ts> [-p <tsconfig.json>] --exe [--native-numbers] [-o <path.exe>]',
  '       type-ahk <entry.ts> [-p <tsconfig.json>] --preview-project [-o <file.json>]',
  '       type-ahk --locate <path.ahk> <line>',
].join('\n')

function incorrectUsage(): number {
  console.error(usage)
  return 2
}

function describe({ file, line, column, code, message }: Diagnostic): string {
  const location = file && line !== undefined ? `${file}:${line}:${column}` : file
  return [location, code, message].filter(Boolean).join(' ')
}

function stage<T>(output: string, build: (directory: string) => T): T {
  const temp = mkdtempSync(join(dirname(output), '.type-ahk-'))
  try {
    return build(temp)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

function compileToFile(file: string, options: Parameters<typeof compile>[0], embedJavaScript: boolean): boolean {
  const result = compile(options)
  if (!result.ok) {
    for (const diagnostic of result.diagnostics) console.error(describe(diagnostic))
    return false
  }
  if (embedJavaScript && result.javaScriptPackages) {
    const dll = process.env.TYPE_AHK_JS_DLL
    if (!dll) throw new Error('Set TYPE_AHK_JS_DLL to the Windows x64 JavaScript engine DLL to package JavaScript imports.')
    copyFileSync(dll, join(dirname(file), 'type-ahk-js.dll'))
  }
  const code = result.sourceMap ? appendSourceMap(result.code, result.sourceMap) : result.code
  writeFileSync(file, '\ufeff' + code, 'utf8')
  return true
}

function locate(script: string, line: number): number {
  const source = findSourcePosition(readFileSync(script, 'utf8'), line)
  if (!source) {
    console.error(`Generated line ${line} has no TypeScript source location.`)
    return 1
  }
  console.log(`${resolve(dirname(script), source.file)}:${source.line}:${source.column}`)
  return 0
}

function main(args: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        output: { type: 'string', short: 'o' },
        project: { type: 'string', short: 'p' },
        help: { type: 'boolean', short: 'h' },
        exe: { type: 'boolean' },
        'source-map': { type: 'boolean' },
        'native-numbers': { type: 'boolean' },
        'preview-project': { type: 'boolean' },
        locate: { type: 'boolean' },
      },
    })
    if (values.help) {
      console.log(usage)
      return 0
    }
    const [entry, lineText] = positionals
    const map = values['source-map'] ?? false
    const nativeNumbers = values['native-numbers'] ?? false
    const project = values.project
    const preview = values['preview-project'] ?? false
    if (values.locate) {
      const line = Number(lineText)
      if (positionals.length !== 2 || !entry?.endsWith('.ahk') || !/^[1-9]\d*$/.test(lineText ?? '') ||
          !Number.isSafeInteger(line) || values.output !== undefined || project !== undefined || values.exe || map || preview || nativeNumbers) {
        return incorrectUsage()
      }
      return locate(entry, line)
    }
    const extension = preview ? '.json' : values.exe ? '.exe' : '.ahk'
    const output = values.output ?? entry?.replace(/\.ts$/, preview ? '.preview.json' : extension)
    if (positionals.length !== 1 || !entry?.endsWith('.ts') || !output?.endsWith(extension) ||
        (values.exe && map) || (preview && (map || values.exe || nativeNumbers)) || project === '') {
      return incorrectUsage()
    }
    const packager = values.exe ? windowsPackager() : undefined
    return stage(output, (directory) => {
      if (preview) {
        const captured = capturePreviewProject({ entry, ...(project === undefined ? {} : { project }) }, output)
        if (!captured.ok) {
          for (const diagnostic of captured.diagnostics) console.error(describe(diagnostic))
          return 1
        }
        const snapshot = join(directory, 'project.json')
        writeFileSync(snapshot, JSON.stringify(captured.snapshot) + '\n')
        renameSync(snapshot, output)
        return 0
      }
      const script = join(directory, 'script.ahk')
      if (!compileToFile(script, { entry, output: packager ? script : output, sourceMap: map, nativeNumbers,
        ...(project === undefined ? {} : { project }),
      }, !!packager)) return 1
      const artifact = packager ? join(directory, 'program.exe') : script
      if (packager) packageExe(packager, script, artifact)
      renameSync(artifact, output)
      return 0
    })
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? String(error.code) : ''
    const message = error instanceof Error ? error.message : String(error)
    console.error(message)
    if (code.startsWith('ERR_PARSE_ARGS_')) {
      return incorrectUsage()
    }
    return 1
  }
}

process.exitCode = main(process.argv.slice(2))
