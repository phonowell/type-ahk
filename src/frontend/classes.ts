import ts from 'typescript'
import { unsupported } from './diagnostic.js'

type ClassKey = ts.Identifier | ts.PrivateIdentifier | ts.StringLiteralLike | ts.NumericLiteral
export type FunctionNode =
  | ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction
  | ts.ConstructorDeclaration | ts.MethodDeclaration | ts.AccessorDeclaration

export function classKey(node: ts.Node): ClassKey {
  if (ts.isBigIntLiteral(node)) return ts.factory.createStringLiteral(BigInt(node.text.slice(0, -1)).toString())
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node) || ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node
  if (ts.isComputedPropertyName(node) && (ts.isStringLiteralLike(node.expression) || ts.isNumericLiteral(node.expression))) {
    return node.expression
  }
  return unsupported(node)
}

export function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node)?.some((modifier) => modifier.kind === kind) ?? false)
}

export function classHeritage(node: ts.ClassLikeDeclaration): ts.Expression | undefined {
  return node.heritageClauses?.find((clause) => clause.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression
}

export function rejectDecorators(node: ts.Node): void {
  const decorator = decoratorsOf(node)[0]
  if (decorator) unsupported(decorator)
}

export function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : []
}
