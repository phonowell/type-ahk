import ts from 'typescript'
import { classHeritage, decoratorsOf } from '../classes.js'

export function isBlockFunction(node: ts.Statement): node is ts.FunctionDeclaration {
  return ts.isFunctionDeclaration(node) && !ts.isSourceFile(node.parent) && !ts.isModuleBlock(node.parent) &&
    !(ts.isBlock(node.parent) && ts.isFunctionLike(node.parent.parent))
}

export function needsReceiver(node: ts.FunctionDeclaration | ts.FunctionExpression): boolean {
  const first = node.parameters[0]?.name
  if (first && ts.isIdentifier(first) && first.text === 'this') return true
  const visitsThis = (child: ts.Node): true | undefined => {
    if (child.kind === ts.SyntaxKind.ThisKeyword) return true
    if (ts.isClassLike(child)) {
      const parent = classHeritage(child)
      return decoratorsOf(child).some(visitsThis) || (parent && visitsThis(parent)) ||
        child.members.some((member) => decoratorsOf(member).some(visitsThis) ||
          member.name && ts.isComputedPropertyName(member.name) && visitsThis(member.name)) ? true : undefined
    }
    if (ts.isTypeNode(child) || ts.isFunctionLike(child) && !ts.isArrowFunction(child)) return
    return ts.forEachChild(child, visitsThis)
  }
  return !!node.body && !!visitsThis(node.body)
}
