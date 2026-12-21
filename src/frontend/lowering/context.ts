import type ts from 'typescript'
import type { Expression, FunctionDeclaration, Statement } from '../../ahk.js'
import type { SuspensionSite } from '../suspended-expression.js'
import type { Lowering } from '../lower.js'
import type { IndexedModuleTarget } from '../module-namespaces.js'
import type { ModuleGraph } from '../modules.js'

interface FunctionEnvironment {
  receiver?: Expression
  argumentsObject?: Expression
  superHome?: Expression
  objectHome?: Expression
  newTarget?: Expression
  runSuper?: (args: readonly Expression[]) => Expression
}

export interface Scope extends FunctionEnvironment {
  kind: 'global' | 'local'
  functionCells?: Statement[]
  callbacks: FunctionDeclaration[]
  globals: Set<string>
  closureAnchor?: string
  afterSuper?: () => Statement[]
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

interface SuspensionJump {
  callback: string
  cleanup?: SuspensionCleanup
}

export interface SuspensionCleanup {
  callback: string
  parent?: SuspensionCleanup
}

export interface FunctionOptions extends FunctionEnvironment {
  anchor?: string
  initialize?: (scope: Scope) => Statement[]
  afterSuper?: boolean
  receiverParameter?: string
  captureNewTarget?: boolean
  expressionSuper?: boolean
  generatorOwner?: string
}

export interface LoweringProject {
  readonly files: ReadonlySet<ts.SourceFile>
  readonly indices: ReadonlyMap<ts.SourceFile, number>
  readonly dynamicImports: ReadonlyMap<ts.CallExpression, readonly IndexedModuleTarget[]>
  readonly projectWideImports: ReadonlySet<ts.CallExpression>
  readonly aliases: ModuleGraph['projectAliases']
}

export type LoweringContext = Readonly<Pick<Lowering,
  | 'literalFunctions' | 'runtime' | 'bindings' | 'values' | 'numericUpdates' | 'namespaces' | 'project'
  | 'statements' | 'classes' | 'functions' | 'suspension' | 'suspendedLoops'
  | 'expressions' | 'assignments' | 'calls' | 'members' | 'records'
  | 'webViewPage' | 'runtimeCall'
>>
