import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { resolvedSymbol } from './bindings.js'
import { fail } from './diagnostic.js'
import { canonicalPath } from './files.js'
import type { SourceFiles } from './files.js'

// Scan external code without rewriting it. Dynamic variable references can
// assemble a helper name from arbitrary data. Unknown syntax stays open.
function needsOpaqueRuntime(source: string | undefined): boolean {
  if (source === undefined || source.includes('\0')) return true
  let block = false
  for (const line of source.split(/\r\n?|\n/)) {
    const code = line.trimStart()
    if (block) {
      if (code.startsWith('*/')) {
        if (!/^\*\/(?:\s*|\s+;.*)$/.test(code)) return true
        block = false
      } else if (code.includes('*/')) return true
      continue
    }
    if (code.startsWith('/*')) {
      if (code.includes('*/', 2)) return true
      block = true
      continue
    }
    if (/^#include/i.test(code)) return true
    // Consume escapes and complete literals before testing references.
    // A lone delimiter may open a continuation section.
    const tokens = /`.|"(?:`.|[^`"])*"|'(?:`.|[^`'])*'|((?:^|[ \t]);)|(["'`%]|\bts_runtime_)/gi
    for (const [, comment, opaque] of code.matchAll(tokens)) {
      if (comment) break
      if (opaque) return true
    }
  }
  return block
}

export class NativeLibraries {
  // External AHK can resolve private helpers dynamically or include further files.
  // In that case the generated program alone cannot establish reachability.
  opaqueRuntime = false
  readonly includes = new Map<string, string>()
  readonly functions = new Map<ts.Symbol, string>()
  private readonly owners = new Map<string, { file: string; name: string }>()

  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly output: string,
    private readonly files: SourceFiles,
  ) {}

  private fileIdentity(path: string): string {
    return canonicalPath(this.files.realpath?.(path) ?? path, this.files.useCaseSensitiveFileNames)
  }

  add(specifier: ts.StringLiteral, clause: ts.ImportClause | undefined): void {
    const bindings = clause?.namedBindings
    if (clause?.name || !bindings || !ts.isNamedImports(bindings) || bindings.elements.length === 0) {
      return fail(specifier, 'Use named imports for AutoHotkey library functions.')
    }
    const members = bindings.elements.filter((member) => !member.isTypeOnly)
    if (members.length === 0) return

    const path = resolve(dirname(specifier.getSourceFile().fileName), specifier.text)
    if (!this.files.fileExists(path)) {
      return fail(specifier, `AutoHotkey library not found: ${specifier.text}`, 'AHK1005')
    }
    const identity = this.fileIdentity(path)
    if (identity === this.fileIdentity(this.output)) {
      return fail(specifier, 'The output script would overwrite this AutoHotkey library.', 'AHK1005')
    }
    if (!this.includes.has(identity)) {
      const directory = dirname(this.output)
      let ancestor = directory
      while (!this.files.directoryExists(ancestor) && dirname(ancestor) !== ancestor) ancestor = dirname(ancestor)
      const physicalDirectory = resolve(this.files.realpath?.(ancestor) ?? ancestor, relative(ancestor, directory))
      const include = relative(physicalDirectory, this.files.realpath?.(path) ?? path)
      if (isAbsolute(include)) {
        return fail(specifier, 'The output script and AutoHotkey library must be on the same volume.', 'AHK1005')
      }
      const parts = include.split(sep)
      if (parts.some((part) => /[\x00-\x1f<>:"/\\|?*%`]|\p{Surrogate}/u.test(part))) {
        return fail(specifier, 'The library path cannot be represented in an AutoHotkey include.', 'AHK1005')
      }
      const source = this.files.readFile(path)
      if (needsOpaqueRuntime(source)) this.opaqueRuntime = true
      this.includes.set(identity, parts.join('\\'))
    }

    const declarations = this.fileIdentity(path.replace(/\.ahk$/, '.d.ahk.ts'))
    for (const member of members) {
      const symbol = resolvedSymbol(this.checker, member.name)
      const name = (member.propertyName ?? member.name).text
      if (symbol.name !== name || !symbol.declarations?.length || symbol.declarations.some(
        (declaration) => !ts.isFunctionDeclaration(declaration) ||
          this.fileIdentity(declaration.getSourceFile().fileName) !== declarations,
      )) {
        return fail(member, 'Declare the imported function in the adjacent .d.ahk.ts file using its AutoHotkey name.')
      }
      if (!/^[a-z_][a-z0-9_]*$/i.test(name) || /^ts_/i.test(name)) {
        return fail(member, 'Use an AutoHotkey function name with ASCII letters, digits and underscores, outside the ts_ prefix.')
      }
      const key = name.toLowerCase()
      const owner = this.owners.get(key)
      if (owner && (owner.file !== identity || owner.name !== name)) {
        return fail(member, `AutoHotkey function ${name} conflicts with imported function ${owner.name}.`)
      }
      this.owners.set(key, { file: identity, name })
      this.functions.set(symbol, name)
    }
  }
}
