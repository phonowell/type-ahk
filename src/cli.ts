#!/usr/bin/env node
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { compile } from './index.js'
import type { Diagnostic } from './index.js'
import { packageExe, windowsPackager } from './package-exe.js'

const usage = 'Usage: type-ahk <entry.ts> [-o <path.ahk>]\n       type-ahk <entry.ts> --exe [-o <path.exe>]'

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

function compileToFile(entry: string, outputReference: string, file: string): boolean {
  const result = compile({ entry, output: outputReference })
  if (!result.ok) {
    for (const diagnostic of result.diagnostics) console.error(describe(diagnostic))
    return false
  }
  writeFileSync(file, '\ufeff' + result.code, 'utf8')
  return true
}

function main(args: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        output: { type: 'string', short: 'o' },
        help: { type: 'boolean', short: 'h' },
        exe: { type: 'boolean' },
      },
    })
    if (values.help) {
      console.log(usage)
      return 0
    }
    const [entry] = positionals
    const extension = values.exe ? '.exe' : '.ahk'
    const output = values.output ?? entry?.replace(/\.ts$/, extension)
    if (positionals.length !== 1 || !entry?.endsWith('.ts') || !output?.endsWith(extension)) {
      console.error(usage)
      return 2
    }
    const packager = values.exe ? windowsPackager() : undefined
    return stage(output, (directory) => {
      const script = join(directory, 'script.ahk')
      if (!compileToFile(entry, packager ? script : output, script)) return 1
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
      console.error(usage)
      return 2
    }
    return 1
  }
}

process.exitCode = main(process.argv.slice(2))
