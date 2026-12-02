import ts from 'typescript'
import { fail } from './diagnostic.js'

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

export function readJsonModule(file: ts.SourceFile): JsonValue {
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
