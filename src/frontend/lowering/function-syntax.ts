import ts from 'typescript'
import { classHeritage, decoratorsOf } from '../classes.js'
import { literalEvalUses } from '../literal-functions.js'

export function functionLength(node: ts.FunctionLikeDeclaration): number {
  let length = 0
  for (const { name, initializer, dotDotDotToken } of node.parameters) {
    if (ts.isIdentifier(name) && name.text === 'this') continue
    if (initializer || dotDotDotToken) break
    length++
  }
  return length
}

export function classLength(node: ts.ClassLikeDeclaration): number {
  const constructor = node.members.find((member): member is ts.ConstructorDeclaration =>
    ts.isConstructorDeclaration(member) && !!member.body)
  return constructor ? functionLength(constructor) : 0
}

export function inferredFunctionName(node: ts.Expression): string {
  let value = node
  while (value.parent && (ts.isParenthesizedExpression(value.parent) || ts.isAsExpression(value.parent) ||
         ts.isSatisfiesExpression(value.parent) || ts.isTypeAssertionExpression(value.parent) || ts.isNonNullExpression(value.parent))) {
    value = value.parent
  }
  const context = value.parent
  if (!context) return ''
  if (ts.isExportAssignment(context) && !context.isExportEquals) return 'default'
  if (ts.isShorthandPropertyAssignment(context) && context.objectAssignmentInitializer === value) return context.name.text
  if ((ts.isVariableDeclaration(context) || ts.isParameter(context) || ts.isBindingElement(context)) &&
      context.initializer === value && ts.isIdentifier(context.name)) return context.name.text
  if ((ts.isPropertyAssignment(context) || ts.isPropertyDeclaration(context)) && context.initializer === value &&
      !ts.isComputedPropertyName(context.name)) {
    if (ts.isPropertyAssignment(context) && !ts.isNumericLiteral(context.name) && context.name.text === '__proto__') return ''
    return context.name.text
  }
  if (ts.isBinaryExpression(context) && context.right === value && [ts.SyntaxKind.EqualsToken, ts.SyntaxKind.BarBarEqualsToken,
    ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken].includes(context.operatorToken.kind)) {
    let left = context.left
    while (ts.isParenthesizedExpression(left) || ts.isNonNullExpression(left)) left = left.expression
    if (ts.isIdentifier(left)) return left.text
  }
  return ''
}

export function isAnonymousFunctionDefinition(value: ts.Expression): boolean {
  while (ts.isParenthesizedExpression(value) || ts.isAsExpression(value) || ts.isSatisfiesExpression(value) ||
         ts.isTypeAssertionExpression(value) || ts.isNonNullExpression(value)) value = value.expression
  return ts.isArrowFunction(value) || (ts.isFunctionExpression(value) || ts.isClassExpression(value)) && !value.name
}

export function isBlockFunction(node: ts.Statement): node is ts.FunctionDeclaration {
  return ts.isFunctionDeclaration(node) && !ts.isSourceFile(node.parent) && !ts.isModuleBlock(node.parent) &&
    !(ts.isBlock(node.parent) && ts.isFunctionLike(node.parent.parent))
}

export function needsReceiver(node: ts.FunctionDeclaration | ts.FunctionExpression): boolean {
  const first = node.parameters[0]?.name
  if (first && ts.isIdentifier(first) && first.text === 'this') return true
  const visitsThis = (child: ts.Node): true | undefined => {
    if (child.kind === ts.SyntaxKind.ThisKeyword) return true
    if (literalEvalUses(child, visitsThis)) return true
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

export function isOrdinaryFunction(node: ts.FunctionLikeDeclaration): boolean {
  return (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) && !node.asteriskToken &&
    !ts.getModifiers(node)?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)
}

export function usesFunctionNewTarget(node: ts.FunctionLikeDeclaration): boolean {
  if (!isOrdinaryFunction(node)) return false
  const visit = (child: ts.Node): true | undefined => {
    if (ts.isMetaProperty(child) && child.keywordToken === ts.SyntaxKind.NewKeyword) return true
    if (literalEvalUses(child, visit)) return true
    if (ts.isTypeNode(child) || ts.isClassLike(child) || ts.isFunctionLike(child) && !ts.isArrowFunction(child)) return
    return ts.forEachChild(child, visit)
  }
  return !!ts.forEachChild(node, visit)
}
