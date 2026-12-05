import ts from 'typescript'
import type { Bindings } from './bindings.js'
import { arithmeticOperators, compoundOperators } from './operators.js'

const floatOperators = new Set(['+', '-', '*'])

type Update = ts.BinaryExpression | ts.PrefixUnaryExpression | ts.PostfixUnaryExpression

function isUpdate(node: ts.Node): node is ts.PrefixUnaryExpression | ts.PostfixUnaryExpression {
  return (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
    (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)
}

function assignmentOperator(kind: ts.SyntaxKind): boolean {
  return kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment
}

function writesBinding(node: ts.Node): boolean {
  return isUpdate(node) || ts.isBinaryExpression(node) && assignmentOperator(node.operatorToken.kind)
}

function contains(node: ts.Node, predicate: (child: ts.Node) => boolean): boolean {
  if (ts.isFunctionLike(node) || ts.isTypeNode(node)) return false
  return predicate(node) || !!ts.forEachChild(node, (child) => contains(child, predicate) || undefined)
}

function owner(node: ts.Node): ts.Node {
  while (!ts.isFunctionLike(node) && !ts.isSourceFile(node) && !ts.isClassStaticBlockDeclaration(node) &&
      !ts.isModuleBlock(node)) node = node.parent
  return node
}

function intersect(left: ReadonlySet<ts.Symbol>, right: ReadonlySet<ts.Symbol>): Set<ts.Symbol> {
  return new Set([...left].filter((symbol) => right.has(symbol)))
}

export class NumericUpdates {
  private readonly proven = new WeakSet<Update>()
  private readonly stableLeftOperands = new WeakSet<ts.BinaryExpression>()

  constructor(
    private readonly checker: ts.TypeChecker,
    private readonly native: Pick<Bindings, 'native' | 'nativeMember' | 'namespaceMember'>,
  ) {}

  has(update: Update): boolean {
    return this.proven.has(update)
  }

  hasStableLeftOperand(node: ts.BinaryExpression): boolean {
    return this.stableLeftOperands.has(node)
  }

  analyze(file: ts.SourceFile): void {
    const captured = new Set<ts.Symbol>()
    const bodies: (ts.SourceFile | ts.Block)[] = [file]
    const nativeOperandCandidates: ts.BinaryExpression[] = []
    const visit = (node: ts.Node): void => {
      if (ts.isTypeNode(node)) return
      if (ts.isFunctionLike(node) && 'body' in node && node.body && ts.isBlock(node.body)) bodies.push(node.body)
      if (ts.isBinaryExpression(node) && ts.isIdentifier(node.left) &&
          (ts.isPropertyAccessExpression(node.right) || ts.isCallExpression(node.right))) {
        nativeOperandCandidates.push(node)
      }
      if (ts.isIdentifier(node)) {
        const symbol = ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
          ? this.checker.getShorthandAssignmentValueSymbol(node.parent) : this.checker.getSymbolAtLocation(node)
        const declaration = symbol?.valueDeclaration
        if (symbol && declaration && ts.isVariableDeclaration(declaration) &&
            (owner(node) !== owner(declaration) || ts.isExportSpecifier(node.parent))) captured.add(symbol)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)

    const bindings = new WeakMap<ts.Identifier, ts.Symbol | null>()
    const binding = (node: ts.Node): ts.Symbol | undefined => {
      if (!ts.isIdentifier(node)) return
      const cached = bindings.get(node)
      if (cached !== undefined) return cached ?? undefined
      const symbol = this.checker.getSymbolAtLocation(node)
      const declaration = symbol?.valueDeclaration
      if (symbol && !captured.has(symbol) && declaration && ts.isVariableDeclaration(declaration) &&
          ts.isVariableDeclarationList(declaration.parent) && declaration.parent.flags & ts.NodeFlags.BlockScoped &&
          !(declaration.parent.flags & ts.NodeFlags.Using) && owner(node) === owner(declaration)) {
        const statement = declaration.parent.parent
        if (!ts.isVariableStatement(statement) || !statement.modifiers?.some(({ kind }) =>
          kind === ts.SyntaxKind.ExportKeyword || kind === ts.SyntaxKind.DeclareKeyword)) {
          bindings.set(node, symbol)
          return symbol
        }
      }
      bindings.set(node, null)
    }
    const numericType = new WeakMap<ts.Expression, boolean>()
    const hasNumberType = (node: ts.Expression): boolean => {
      const cached = numericType.get(node)
      if (cached !== undefined) return cached
      const result = !!(this.checker.getTypeAtLocation(node).flags & ts.TypeFlags.NumberLike)
      numericType.set(node, result)
      return result
    }
    const nativeNumbers = new WeakMap<ts.Expression, boolean>()
    const nativeNumber = (node: ts.Expression): boolean => {
      const cached = nativeNumbers.get(node)
      if (cached !== undefined) return cached
      let proven = false
      if (!ts.isOptionalChain(node) && hasNumberType(node) && !contains(node, writesBinding)) {
        if (ts.isPropertyAccessExpression(node) && !this.native.namespaceMember(node)) {
          proven = this.native.nativeMember(node)?.kind === 'value'
        } else if (ts.isCallExpression(node)) {
          const target = node.expression
          if (ts.isIdentifier(target)) proven = this.native.native(target)?.kind === 'function'
          else if (ts.isPropertyAccessExpression(target) && !this.native.namespaceMember(target)) {
            proven = this.native.nativeMember(target)?.kind === 'function'
          }
        }
      }
      nativeNumbers.set(node, proven)
      return proven
    }
    for (const candidate of nativeOperandCandidates) {
      if (binding(candidate.left) && nativeNumber(candidate.right)) this.stableLeftOperands.add(candidate)
    }
    const numeric = (node: ts.Expression, facts: ReadonlySet<ts.Symbol>): boolean => {
      if (ts.isNumericLiteral(node)) return true
      if (ts.isParenthesizedExpression(node)) return numeric(node.expression, facts)
      if (ts.isIdentifier(node)) {
        const symbol = binding(node)
        return !!symbol && facts.has(symbol) && hasNumberType(node)
      }
      if (ts.isPropertyAccessExpression(node) || ts.isCallExpression(node)) return nativeNumber(node)
      if (ts.isPrefixUnaryExpression(node) &&
          (node.operator === ts.SyntaxKind.PlusToken || node.operator === ts.SyntaxKind.MinusToken)) {
        return numeric(node.operand, facts)
      }
      if (!ts.isBinaryExpression(node) || !floatOperators.has(arithmeticOperators.get(node.operatorToken.kind) ?? ''))
        return false
      const left = numeric(node.left, facts)
      const right = numeric(node.right, facts)
      // These operations lower to AHK arithmetic when both operands have Number types.
      // A successful operation with a Float operand has a Float result.
      return left && right || (left || right) && hasNumberType(node.left) && hasNumberType(node.right) &&
        !contains(node, writesBinding)
    }
    const write = (symbol: ts.Symbol, isNumber: boolean, facts: Set<ts.Symbol>): boolean => {
      if (isNumber) facts.add(symbol)
      else facts.delete(symbol)
      return isNumber
    }
    const expression = (node: ts.Expression, facts: Set<ts.Symbol>, mark: boolean): boolean => {
      if (ts.isParenthesizedExpression(node)) return expression(node.expression, facts, mark)
      if (isUpdate(node)) {
        const symbol = binding(node.operand)
        if (symbol) {
          const isNumber = facts.has(symbol)
          if (isNumber && mark) this.proven.add(node)
          return isNumber
        }
      }
      if (ts.isBinaryExpression(node) && assignmentOperator(node.operatorToken.kind)) {
        const symbol = binding(node.left)
        const operator = node.operatorToken.kind
        if (symbol && operator === ts.SyntaxKind.EqualsToken)
          return write(symbol, expression(node.right, facts, mark), facts)
        if (symbol && floatOperators.has(arithmeticOperators.get(compoundOperators.get(operator) ?? operator) ?? '') &&
            facts.has(symbol) && numeric(node.right, facts)) {
          if (mark) this.proven.add(node)
          return true
        }
        if (symbol && !contains(node.right, writesBinding)) return write(symbol, false, facts)
      }
      if (numeric(node, facts)) return true
      if (contains(node, writesBinding)) facts.clear()
      return false
    }
    const declarations = (list: ts.VariableDeclarationList, facts: Set<ts.Symbol>, mark: boolean): void => {
      for (const declaration of list.declarations) {
        const isNumber = !!declaration.initializer && expression(declaration.initializer, facts, mark)
        if (!ts.isIdentifier(declaration.name) || list.flags & ts.NodeFlags.Using) {
          facts.clear()
          continue
        }
        const symbol = binding(declaration.name)
        if (symbol) write(symbol, isNumber, facts)
      }
    }
    const statements = (nodes: readonly ts.Statement[], initial: Set<ts.Symbol>, mark: boolean): Set<ts.Symbol> => {
      let facts = initial
      for (const node of nodes) {
        if (ts.isVariableStatement(node)) declarations(node.declarationList, facts, mark)
        else if (ts.isExpressionStatement(node)) expression(node.expression, facts, mark)
        else if (ts.isBlock(node)) facts = statements(node.statements, facts, mark)
        else if (ts.isIfStatement(node)) {
          expression(node.expression, facts, mark)
          const yes = statements([node.thenStatement], new Set(facts), mark)
          const no = node.elseStatement ? statements([node.elseStatement], new Set(facts), mark) : facts
          facts = intersect(yes, no)
        } else if (ts.isTryStatement(node)) {
          facts = statements(node.tryBlock.statements, facts, mark)
          if (node.catchClause) {
            facts = intersect(facts, statements(node.catchClause.block.statements, new Set(), mark))
          }
          if (node.finallyBlock) facts = statements(node.finallyBlock.statements, new Set(), mark)
        } else if (ts.isForStatement(node) || ts.isWhileStatement(node) || ts.isForOfStatement(node)) {
          if (contains(node.statement, (child) => ts.isBreakStatement(child) || ts.isContinueStatement(child))) {
            facts = new Set()
            continue
          }
          const initializer = ts.isForStatement(node) ? node.initializer : undefined
          const condition = ts.isForStatement(node) ? node.condition : ts.isWhileStatement(node) ? node.expression : undefined
          const step = ts.isForStatement(node) ? node.incrementor : undefined
          let iterationBinding: ts.Symbol | undefined
          if (ts.isForOfStatement(node)) {
            const declaration = ts.isVariableDeclarationList(node.initializer) && node.initializer.declarations[0]
            if (node.awaitModifier || !declaration || !ts.isIdentifier(declaration.name) ||
                !ts.isVariableDeclarationList(node.initializer) || node.initializer.flags & ts.NodeFlags.Using) {
              facts = new Set()
              continue
            }
            expression(node.expression, facts, mark)
            iterationBinding = binding(declaration.name)
          }
          if (initializer) {
            if (ts.isVariableDeclarationList(initializer)) declarations(initializer, facts, mark)
            else expression(initializer, facts, mark)
          }
          // A fact is usable at the loop header only if the entry and back edge agree.
          const iteration = (header: ReadonlySet<ts.Symbol>, record: boolean): Set<ts.Symbol> => {
            const tested = new Set(header)
            if (iterationBinding) tested.delete(iterationBinding)
            if (condition) expression(condition, tested, record)
            const after = statements([node.statement], tested, record)
            if (step) expression(step, after, record)
            return after
          }
          let header = facts
          for (;;) {
            const stable = intersect(header, iteration(header, false))
            if (stable.size === header.size) break
            header = stable
          }
          if (mark) iteration(header, true)
          facts = new Set(header)
          if (condition) expression(condition, facts, false)
        } else if (!ts.isFunctionDeclaration(node) && !ts.isEmptyStatement(node) &&
            !ts.isImportDeclaration(node) && !ts.isExportDeclaration(node) &&
            !ts.isInterfaceDeclaration(node) && !ts.isTypeAliasDeclaration(node)) facts = new Set()
      }
      return facts
    }

    for (const body of bodies) statements(body.statements, new Set(), true)
  }
}
