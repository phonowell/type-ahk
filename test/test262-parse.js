import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'
import ts from 'typescript'
import { compile } from '../dist/index.js'

// The pin in package.json fixes these TS diagnostics. The checker also emits type
// and name-resolution errors, which are insufficient evidence of a JS early error.
const grammarDiagnostics = new Set([
  // Rest parameters, declaration placement and strict-mode syntax.
  1013, 1048, 1090, 1091, 1097, 1100, 1105, 1107, 1108, 1142, 1155, 1156,
  1186, 1190, 1210, 1212, 1213, 1214, 1258, 1308, 1325, 1344, 1346, 1347, 1359, 1450, 1473,
  // Private identifiers, duplicate bindings, super and assignment targets.
  18011, 18016, 2300, 2337, 2364, 2451, 2462, 2481, 2660, 2699, 2779,
])

function isGrammarDiagnostic(code) {
  // 1501 and 1503 describe the TypeScript target, so omit them.
  return grammarDiagnostics.has(code) || code === 1499 || code === 1500 || code === 1502 ||
    code >= 1504 && code <= 1535
}

function javaScriptRejects(file, source, mode) {
  if (mode === 'module') {
    const result = spawnSync(process.execPath, ['--check', '--input-type=module'], {
      input: source, encoding: 'utf8', timeout: 5_000, windowsHide: true,
    })
    return result.status === 1 && /^SyntaxError:/m.test(result.stderr)
  }
  try {
    new Script(source, { filename: file })
    return false
  } catch (error) {
    return error instanceof SyntaxError
  }
}

function javaScriptGrammarErrors(file, original, mode) {
  const options = {
    allowJs: true, checkJs: true, strict: true, noLib: true, noResolve: true,
    target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.ESNext,
    ...(mode === 'module' && { moduleDetection: ts.ModuleDetectionKind.Force }),
  }
  const host = ts.createCompilerHost(options)
  host.getSourceFile = path => path === file ? original : undefined
  const program = ts.createProgram([file], options, host)
  return program.getSemanticDiagnostics(original).filter(({ code }) => isGrammarDiagnostic(code))
}

export function verifyParseFailure(test, file, source, folder) {
  if (test.negative.type !== 'SyntaxError') {
    return { status: 'adaptation failure', reason: 'Unsupported negative parse error type' }
  }
  const js = (test.mode === 'strict' ? '"use strict";\n' : '') + source
  const sourcePath = file.replaceAll('\\', '/')
  const original = ts.createSourceFile(sourcePath, js, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const parserError = original.parseDiagnostics.length !== 0
  const errors = parserError ? original.parseDiagnostics : javaScriptGrammarErrors(sourcePath, original, test.mode)
  if (!errors.length || !parserError && !javaScriptRejects(file, js, test.mode)) {
    return verifyJavaScriptGrammar(test, file, js, folder)
  }
  const expected = new Set()
  for (const { code, start } of errors) {
    if (start === undefined) continue
    const { line, character } = original.getLineAndCharacterOfPosition(start)
    expected.add(`TS${code}:${line + (parserError ? 2 : 1)}:${character + 1}`)
  }
  const entry = join(folder, 'parse.ts')
  writeFileSync(entry, (parserError ? '// @ts-nocheck\n' : '') + js)
  const result = compile({ entry })
  const matched = !result.ok && result.diagnostics.find(({ code, line, column }) => expected.has(`${code}:${line}:${column}`))
  if (matched) {
    const line = matched.line - Number(parserError) - Number(test.mode === 'strict')
    return { status: 'passed', diagnostic: { ...matched, file: test.path, line } }
  }
  return verifyJavaScriptGrammar(test, file, js, folder)
}

// V8 accepts some invalid call targets as web-compatible runtime errors.
// Ask another engine to compile the original script without ever running it.
function quickJsRejectsScript(source) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { getQuickJS } from 'quickjs-emscripten'
    import { readFileSync } from 'node:fs'
    const context = (await getQuickJS()).newContext()
    try {
      const result = context.evalCode(readFileSync(0, 'utf8'), 'input.js', { type: 'global', compileOnly: true })
      try {
        if (result.error && context.dump(result.error)?.name === 'SyntaxError') process.stdout.write('SyntaxError')
      } finally {
        (result.error ?? result.value).dispose()
      }
    } finally {
      context.dispose()
    }
  `], { input: source, encoding: 'utf8', timeout: 5000, windowsHide: true })
  return result.status === 0 && result.stdout === 'SyntaxError'
}

function verifyJavaScriptGrammar(test, file, source, folder) {
  const entry = join(folder, 'parse.js')
  const javaScriptSourceType = test.mode === 'module' ? 'module' : 'script'
  writeFileSync(entry, source)
  const result = compile({ entry, javaScriptSourceType })
  const matched = !result.ok && result.diagnostics.find(({ code, line, column }) => code === 'AHK1010' && line && column)
  if (!matched || (!javaScriptRejects(file, source, test.mode) &&
      !(test.mode === 'strict' && quickJsRejectsScript(source)))) {
    return { status: 'adaptation failure', reason: 'Early error without a verified compiler grammar diagnostic' }
  }
  return {
    status: 'passed',
    diagnostic: { ...matched, file: test.path, line: matched.line - Number(test.mode === 'strict') },
  }
}
