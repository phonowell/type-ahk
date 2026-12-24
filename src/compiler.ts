import { intrinsicDemand, type DemandTrace } from './frontend/intrinsic-demand.js'
import { closedCollections } from './optimizer/collection-proof.js'
import { closeArrays } from './optimizer/closed-arrays.js'
import { optimize } from './optimizer/index.js'
import { dirname, relative } from 'node:path'
import { emit } from './backend/emit.js'
import { call, name } from './ahk.js'
import type { Statement } from './ahk.js'
import { CompileError } from './diagnostic.js'
import type { Diagnostic, SourceMapping } from './diagnostic.js'
import { checkProgram, type CompilerSession } from './frontend/check.js'
import { fail } from './frontend/diagnostic.js'
import { slash } from './frontend/files.js'
import { Lowering } from './frontend/lower.js'

export type CompileResult =
  | { ok: true; code: string; sourceMap?: readonly SourceMapping[]; javaScriptPackages?: true }
  | { ok: false; diagnostics: readonly Diagnostic[] }

export function compileProgram(
  path: string, outputPath: string, session: CompilerSession, includeMap = false,
  report?: (trace: DemandTrace) => void,
): CompileResult {
  try {
    const checked = checkProgram(path, outputPath, session)
    if (!checked.ok) return checked
    const { graph, includes, libraryFunctions, javaScript, functions } = checked
    const { program } = functions
    const { files, nativeDeclarations } = session
    const lowering = new Lowering(
      program.getTypeChecker(), libraryFunctions, nativeDeclarations, files.useCaseSensitiveFileNames,
      (file) => program.isSourceFileDefaultLibrary(file), functions.sites, functions.bindings,
    )
    const root = files.realpath?.(dirname(path)) ?? dirname(path)
    const statements = lowering.modules(graph, (file) =>
      slash(relative(root, files.realpath?.(file) ?? file)), session.javaScriptSourceType === 'script')
    if (javaScript.length) {
      const bundle = session.bundleJavaScript!(javaScript)
      const payload: Statement = {
        kind: 'function', name: 'ts_runtime_jsModuleSource', parameters: [], globals: [], body: [{
          kind: 'return', value: {
            kind: 'array', elements: (bundle.match(/[\s\S]{1,2048}/gu) ?? []).map(value => ({ kind: 'string', value })),
          },
        }],
      }
      const wrappers = javaScript.map(({ alias }): Statement => ({
        kind: 'function', name: alias, parameters: [], rest: 'arguments', globals: [], body: [{
          kind: 'return', value: call(name('ts_runtime_callJavaScript'), [
            { kind: 'string', value: alias }, name('arguments'),
          ]),
        }],
      }))
      lowering.runtime.add('javascriptBridge')
      statements.unshift(payload, ...wrappers)
    }
    const closed = !checked.opaqueRuntime && !javaScript.length && !lowering.webViewPages.length &&
      (lowering.runtime.has('keyedCollections') || lowering.runtime.has('arrayCallbacks') ||
       lowering.runtime.has('arrayReduce') || lowering.runtime.has('arrayMethods') ||
       lowering.runtime.has('arrayMutation') || lowering.runtime.has('dynamicDispatch')) && closedCollections(statements)
    let host = ''
    if (lowering.webViewPages.length) {
      if (!session.bundleWebView) {
        return fail(lowering.webViewPages[0]!, 'Build WebView pages with the type-ahk CLI.')
      }
      host = session.bundleWebView(lowering.webViewPages)
    }
    const boundary = closed ? 'closed collections' : includes.length ? 'include' : checked.opaqueRuntime ? 'opaque runtime'
      : javaScript.length ? 'JavaScript bridge' : host ? 'WebView' :
        session.javaScriptSourceType === 'script' || lowering.runtime.has('scriptGlobal') ? 'global script' :
        lowering.runtime.has('globalObject') || lowering.runtime.has('literalFunction') ? 'global environment' : undefined
    if (boundary) report?.({ reason: boundary })
    const selection = boundary ? undefined : intrinsicDemand(graph.modules, program, report)
    const intrinsicKeys = selection?.keys
    lowering.classes.selectBuiltinMethods(selection?.demand.dynamic.size ? undefined : intrinsicKeys)
    const optimized = optimize(statements, lowering.bindings, lowering.runtime, !!closed)
    if (!includes.length) closeArrays(optimized, lowering.runtime)
    const { code, sourceMap } = emit({
      includes, opaqueRuntime: checked.opaqueRuntime, closedCollections: closed, statements: optimized, runtime: lowering.runtime,
      intrinsicKeys, receiverDemand: selection?.demand,
      classKeys: lowering.bindings.classKeys(),
    }, includeMap, host)
    const companion = javaScript.length ? { javaScriptPackages: true as const } : {}
    if (!sourceMap) return { ok: true, code, ...companion }
    const base = dirname(outputPath)
    return { ok: true, code, ...companion, sourceMap: sourceMap.map((entry) => ({
      ...entry, file: slash(relative(base, entry.file)),
    })) }
  } catch (error) {
    if (error instanceof CompileError) return { ok: false, diagnostics: [error.diagnostic] }
    throw error
  }
}
