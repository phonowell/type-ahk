import ts from 'typescript'
import { fail } from './diagnostic.js'

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

const exportPrefix = 'export default '
const originalModules = new WeakMap<ts.SourceFile, { file: ts.SourceFile; value: JsonValue }>()

function jsonModuleView(file: ts.SourceFile): { text: string; value: JsonValue } | undefined {
  let value: JsonValue
  try {
    value = JSON.parse(file.text.replace(/^\uFEFF/, '')) as JsonValue
  } catch {
    return
  }

  // JSON keeps the last value for a repeated property. Preserve the surviving source spans.
  const duplicates: { start: number; end: number }[] = []
  const visit = (node: ts.Node): void => {
    if (!ts.isObjectLiteralExpression(node)) {
      ts.forEachChild(node, visit)
      return
    }
    const keys = new Set<string>()
    for (let index = node.properties.length - 1; index >= 0; index--) {
      const property = node.properties[index]!
      if (!ts.isPropertyAssignment(property) || !ts.isStringLiteral(property.name)) continue
      const key = property.name.text
      if (keys.has(key)) {
        duplicates.push({ start: property.getStart(file), end: node.properties[index + 1]!.getStart(file) })
      } else {
        keys.add(key)
        visit(property.initializer)
      }
    }
  }
  visit(file)
  let text = file.text
  for (const { start, end } of duplicates.sort((a, b) => b.start - a.start)) {
    text = text.slice(0, start) + text.slice(start, end).replace(/[^\r\n]/g, ' ') + text.slice(end)
  }
  return { text: exportPrefix + text, value }
}

export function withJsonModules(host: ts.CompilerHost): ts.CompilerHost {
  return {
    ...host,
    getSourceFile(...args) {
      const original = host.getSourceFile(...args)
      if (!original || !original.fileName.endsWith('.json')) return original
      const view = jsonModuleView(original)
      if (!view) return original
      const module = ts.createSourceFile(original.fileName, view.text, args[1], true, ts.ScriptKind.TS)
      originalModules.set(module, { file: original, value: view.value })
      return module
    },
  }
}

export function jsonEditorView(file: string, text: string): { text: string; offset: number } {
  const view = jsonModuleView(ts.parseJsonText(file, text))
  return view ? { text: view.text, offset: exportPrefix.length } : { text, offset: 0 }
}

export function originalJsonFile(file: ts.SourceFile): ts.SourceFile {
  return originalModules.get(file)?.file ?? file
}

export function readJsonModule(file: ts.SourceFile): JsonValue {
  const model = originalModules.get(file)
  if (model) return model.value
  const source = file.text.replace(/^\uFEFF/, '')
  try {
    return JSON.parse(source) as JsonValue
  } catch {
    return fail(file.statements[0] ?? file, 'Expected a valid JSON module.')
  }
}

export function checkImportAttributes(
  specifier: ts.StringLiteralLike, attributes: ts.ImportAttributes | undefined, json: boolean,
): void {
  if (!attributes) {
    if (json) fail(specifier, "JSON imports require with { type: 'json' }.")
    return
  }
  const [attribute] = attributes.elements
  if (!json || attributes.token !== ts.SyntaxKind.WithKeyword || attributes.elements.length !== 1 ||
      attribute?.name.text !== 'type' || !ts.isStringLiteral(attribute.value) || attribute.value.text !== 'json') {
    fail(attributes, "Only with { type: 'json' } on a JSON module is supported.")
  }
}
