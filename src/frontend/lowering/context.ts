import type ts from 'typescript'
import type { Expression, FunctionDeclaration, RuntimeFunction, Statement } from '../../ahk.js'
import type { SuspensionSite } from '../suspended-expression.js'
import type { Bindings } from '../bindings.js'
import type { IndexedModuleTarget, ModuleNamespaces } from '../module-namespaces.js'
import type { ModuleGraph } from '../modules.js'
import type { LiteralFunction } from '../literal-functions.js'
import type { Values } from '../values.js'
import type { NumericUpdates } from '../numeric-updates.js'
import type { StatementLowering } from './statements.js'
import type { ClassLowering } from './classes.js'
import type { FunctionLowering } from './functions.js'
import type { SuspensionLowering } from './suspension.js'
import type { SuspendedLoopLowering } from './suspended-loops.js'
import type { ExpressionLowering } from './expressions.js'
import type { AssignmentLowering } from './assignments.js'
import type { CallLowering } from './calls.js'
import type { MemberLowering } from './members.js'
import type { RecordLowering } from './records.js'

export interface Scope {
  kind: 'global' | 'local'
  callbacks: FunctionDeclaration[]
  globals: Set<string>
  closureAnchor?: string
  receiver?: Expression
  argumentsObject?: Expression
  superHome?: Expression
  newTarget?: Expression
  afterSuper?: () => Statement[]
  runSuper?: (args: readonly Expression[]) => Expression
  asyncResult?: string
  suspensionJumps?: ReadonlyMap<ts.Statement, { next?: SuspensionJump; after: SuspensionJump }>
  exceptionHandler?: string
  cleanup?: SuspensionCleanup
  generator?: string
  syncContinuation?: boolean
  suspensionSites?: Map<Expression, SuspensionSite>
  sharedBindings?: ReadonlySet<string>
  module?: ModuleScope
}

interface ModuleScope {
  bindings: ReadonlySet<string>
  declarations: Statement[]
}

export interface SuspensionJump {
  callback: string
  cleanup?: SuspensionCleanup
}

export interface SuspensionCleanup {
  callback: string
  parent?: SuspensionCleanup
}

export interface FunctionOptions {
  anchor?: string
  receiver?: Expression
  argumentsObject?: Expression
  initialize?: (scope: Scope) => Statement[]
  afterSuper?: boolean
  receiverParameter?: string
  superHome?: Expression
  newTarget?: Expression
  captureNewTarget?: boolean
  expressionSuper?: boolean
  runSuper?: Scope['runSuper']
  generatorOwner?: string
}

export interface LoweringProject {
  readonly files: ReadonlySet<ts.SourceFile>
  readonly indices: ReadonlyMap<ts.SourceFile, number>
  readonly dynamicImports: ReadonlyMap<ts.CallExpression, readonly IndexedModuleTarget[]>
  readonly projectWideImports: ReadonlySet<ts.CallExpression>
  readonly aliases: ModuleGraph['projectAliases']
}

export interface LoweringContext {
  readonly literalFunctions: ReadonlyMap<ts.Node, LiteralFunction>
  readonly runtime: Set<RuntimeFunction>
  readonly bindings: Bindings
  readonly values: Values
  readonly numericUpdates: NumericUpdates
  readonly namespaces: ModuleNamespaces
  readonly project: LoweringProject
  readonly statements: StatementLowering
  readonly classes: ClassLowering
  readonly functions: FunctionLowering
  readonly suspension: SuspensionLowering
  readonly suspendedLoops: SuspendedLoopLowering
  readonly expressions: ExpressionLowering
  readonly assignments: AssignmentLowering
  readonly calls: CallLowering
  readonly members: MemberLowering
  readonly records: RecordLowering
  webViewPage(node: ts.CallExpression): Expression
  runtimeCall(helper: RuntimeFunction, args: readonly Expression[]): Expression
}
