#!/usr/bin/env node
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { compile } from './index.js'
import type { Diagnostic } from './index.js'

const usage = 'Usage: type-ahk <entry.ts> [-o <path.ahk>]'

function describe({ file, line, column, code, message }: Diagnostic): string {
  const location = file && line !== undefined ? `${file}:${line}:${column}` : file
  return [location, code, message].filter(Boolean).join(' ')
}

function writeOutput(output: string, code: string): void {
  const temp = mkdtempSync(join(dirname(output), '.type-ahk-'))
  try {
    const staged = join(temp, 'script.ahk')
    writeFileSync(staged, '\ufeff' + code, 'utf8')
    renameSync(staged, output)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

function main(args: string[]): number {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { output: { type: 'string', short: 'o' }, help: { type: 'boolean', short: 'h' } },
    })
    if (values.help) {
      console.log(usage)
      return 0
    }
    const [entry] = positionals
    const output = values.output ?? entry?.replace(/\.ts$/, '.ahk')
    if (positionals.length !== 1 || !entry?.endsWith('.ts') || !output?.endsWith('.ahk')) {
      console.error(usage)
      return 2
    }
    const result = compile({ entry, output })
    if (result.ok) {
      writeOutput(output, result.code)
      return 0
    }
    for (const diagnostic of result.diagnostics) console.error(describe(diagnostic))
    return 1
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
