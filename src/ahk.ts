import type { SourcePosition } from './diagnostic.js'
import type { NumericFunction } from './numeric-ir.js'

export type Expression =
  | { kind: 'name'; text: string }
  | { kind: 'string'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'unary'; operator: '!' | '+' | '-'; operand: Expression }
  | { kind: 'binary'; operator: BinaryOperator; left: Expression; right: Expression }
  | { kind: 'conditional'; test: Expression; yes: Expression; no: Expression }
  | { kind: 'sequence'; first: Expression; last: Expression }
  | { kind: 'assign-value'; name: string; value: Expression; operator?: FloatUpdateOperator }
  | { kind: 'indexed-write'; target: IndexedValue; value: Expression }
  | { kind: 'member-write'; target: MemberValue; value: Expression }
  | { kind: 'call'; callee: Expression; args: readonly Expression[]; scalarHost?: boolean }
  | { kind: 'group'; value: Expression }
  | { kind: 'spread'; value: Expression }
  | { kind: 'array'; elements: readonly Expression[] }
  | { kind: 'record'; fields: readonly { key: string; value: Expression }[] }
  | MemberValue
  | IndexedValue
  | { kind: 'map-integer-read'; receiver: string; key: string; slot: string }
  | { kind: 'bind'; name: string }

export interface IndexedValue {
  kind: 'indexed'
  object: Expression
  index: Expression
}

export interface MemberValue {
  kind: 'member'
  object: Expression
  property: string
}

export type RuntimeFunction = 'localPush' | 'localGet' | 'localSize' | 'localSlice' | 'localRange' | 'snapshot' | 'arrayGet' | 'arraySet' | 'arrayPush' | 'arrayLike' | 'arrayCallbacks' | 'arraySize' | 'arrayProperties' | 'typedArrayIndex'
  | 'arrayFactory' | 'arrayFrom' | 'arrayMethods' | 'arrayMutation' | 'arrayReduce' | 'arraySlice' | 'arrayCallbackCheck' | 'objectEnumerable' | 'objectEntries'
  | 'keyedCollections' | 'keyedIntrinsic' | 'mapClear' | 'invariantNumbers' | 'privateKeys' | 'integerKeys' | 'mapGet' | 'mapSet' | 'mapDelete' | 'weakCollections' | 'errors' | 'jsonIntrinsic' | 'atomicsIntrinsic' | 'bigintIntrinsic'
  | 'weakReferences'
  | 'nativeCallback' | 'nativeNumberOutput' | 'nativeDllCall' | 'setIconTip'
  | 'javascriptBridge' | 'javascriptValue' | 'webView'
  | 'sharedBuffer' | 'byteArray' | 'typedArrayOperation' | 'dataView' | 'json' | 'stringSplit' | 'stringReplace' | 'stringSearch' | 'advanceStringIndex' | 'stringUnicode' | 'arraySort' | 'date' | 'unicodeCase' | 'functionSource' | 'functionToString'
  | 'intlLocale' | 'intlLocales' | 'intlSegmenter' | 'intlListFormat' | 'intlNumberFormat'
  | 'intlDateFormat' | 'intlDisplayNames' | 'intlSupportedValues' | 'intlUnits' | 'intlObject'
  | 'intlCase' | 'intlCollator' | 'intlPluralRules' | 'intlRelativeTime'
  | 'dynamicDispatch' | 'dynamicDelete' | 'instanceOf'
  | 'dynamicEnumeration'
  | 'numberFormat' | 'math' | 'globalNumber' | 'uri' | 'primitiveOwn' | 'symbolRegistry' | 'symbolProperties'
  | 'recordIntegrity' | 'reflect' | 'bigintConversion' | 'stringConstruct' | 'atomicWait' | 'atomicInteger'
  | 'proxyIntrinsic'
  | 'globalObject'
  | 'scriptGlobal'
  | 'literalFunction'
  | 'intrinsicFunction' | 'functionArity' | 'functionPrototype' | 'argumentsObject' | 'mathObject' | 'stringIntrinsic' | 'symbolIntrinsic' | 'arrayIntrinsic' | 'arrayPrototype' | 'errorIntrinsic' | 'objectIntrinsic' | 'objectPrototypeMethods' | 'stringPrototype' | 'typedArrayIntrinsic' | 'scalarIntrinsic' | 'binaryIntrinsic' | 'dateIntrinsic' | 'promiseIntrinsic'
  | 'iterator' | 'patternIterator'
  | 'null' | 'undefined' | 'isNullish' | 'strictEqual' | 'looseEqual' | 'relational' | 'utf16Order' | 'optionalField' | 'unboundName'
  | 'immutableBinding' | 'tailLoop'
  | 'arrayConcat'
  | 'arrayAt' | 'objectRest' | 'objectPatternSource' | 'generatorPrototype' | 'specialFunction'
  | 'defineField' | 'runtimeClass' | 'privateMember' | 'classKey' | 'construct'
  | 'builtinClass' | 'builtinArrayClass' | 'builtinRegExpClass' | 'builtinErrorClass' | 'regexpPrototype'
  | 'receiverFunction' | 'callWithReceiver' | 'decorators' | 'wellKnownSymbol' | 'symbol' | 'propertyKey'
  | 'enumKey'
  | 'truthy' | 'typeOf' | 'toString' | 'numberString' | 'bitwise' | 'numberSpecial' | 'sameValue' | 'arithmetic' | 'numericUpdate'
  | 'recordMap' | 'recordKeys' | 'recordSpread' | 'recordDelete' | 'recordHas' | 'objectPrototype' | 'objectConvert' | 'propertyDescriptors' | 'ownProperty'
  | 'async' | 'promiseMethods' | 'promiseCombinators' | 'continuation' | 'moduleEvaluation' | 'moduleNamespace' | 'importAttributes' | 'importProject'
  | 'importMeta'
  | 'generator' | 'yieldFrom' | 'asyncGenerator'
  | 'template' | 'stringCoerce' | 'stringOperations'
  | 'dispose' | 'asyncDispose'
  | 'recordCall' | 'recordSpreadInto'
  | 'arrayWithHoles' | 'arrayDelete' | 'arrayHas' | 'arrayKey'
  | 'regexp' | 'regexpIntrinsic'
  | 'regexpMatch' | 'regexpMatchAll' | 'stringIterator'
  | 'bigint'
  | 'stringItems'

export type BinaryOperator = '&' | '>>'
  | '+' | '-' | '*' | '/' | '**' | '.' | '==' | '!==' | '<' | '<=' | '>' | '>=' | '&&' | '||' | 'is'

type FloatUpdateOperator = '+' | '-' | '*'

export interface FunctionDeclaration {
  kind: 'function'
  name: string
  parameters: readonly { name: string; optional?: boolean }[]
  rest?: string
  globals: readonly string[]
  body: readonly Statement[]
  liveMap?: { inputs: readonly string[]; value: Expression; prefix?: number; fallback: Expression }
  arrayPipeline?: readonly { name: string; kernel: NonNullable<FunctionDeclaration['arrayKernel']> }[]
  arrayKernel?: { method: 'map' | 'filter' | 'reduce'; inputs: readonly string[]; value: Expression; fallback?: Expression }
  nativeNumbers?: NumericFunction
  source?: SourcePosition
}

type ClassMember =
  | { kind: 'method'; static: boolean; method: FunctionDeclaration }
  | {
    kind: 'property'; static: boolean; name: string
    get?: FunctionDeclaration
    set?: FunctionDeclaration
  }

export interface ClassDeclaration {
  kind: 'class'
  name: string
  base?: string
  members: readonly ClassMember[]
}

export interface CollectionPlan {
  methods: ReadonlyMap<string, 'array' | 'map'>
  readsSize: boolean
}

export interface ReceiverDemand {
  constructors: ReadonlySet<string>
  byFamily: ReadonlyMap<string, ReadonlySet<string>>
  dynamic: ReadonlySet<string>
  changed: boolean
}

export interface Script {
  receiverDemand?: ReceiverDemand | undefined
  intrinsicKeys?: ReadonlySet<string> | undefined
  opaqueRuntime?: boolean
  closedCollections?: CollectionPlan | false
  includes: readonly string[]
  statements: readonly Statement[]
  runtime: ReadonlySet<RuntimeFunction>
  classKeys: ReadonlyMap<string, string>
}

type StatementBody =
  | FunctionDeclaration
  | ClassDeclaration
  | { kind: 'declaration'; scope: 'local' | 'global' | 'static'; name: string; value?: Expression }
  | { kind: 'assignment'; name: string; value: Expression; operator?: FloatUpdateOperator }
  | { kind: 'indexed-assignment'; target: IndexedValue; value: Expression }
  | { kind: 'member-assignment'; target: MemberValue; value: Expression }
  | { kind: 'expression'; expression: Expression }
  | { kind: 'return'; value?: Expression }
  | { kind: 'if'; test: Expression; then: readonly Statement[]; otherwise?: readonly Statement[] }
  | { kind: 'while'; test: Expression; body: readonly Statement[]
      batch?: { fallback: Statement; target: string; kernel: NumericFunction; helper: string; result: string; items: string; counter: string; count: number } }
  | { kind: 'counted-loop'; counter?: string; count: number; body: readonly Statement[]
      region?: { target: string; kernel: NumericFunction; helper: string; result: string } }
  | { kind: 'once'; body: readonly Statement[] }
  | { kind: 'break' | 'continue'; depth?: number }
  | { kind: 'throw'; value: Expression }
  | {
    kind: 'try'
    body: readonly Statement[]
    catch?: { binding?: string; body: readonly Statement[] }
    finally?: readonly Statement[]
  }
  | {
    kind: 'array-loop'
    scope: 'local' | 'global'
    items: Expression
    valueName: string
    itemName: string
    simpleBinding?: boolean
    mapLoop?: { flag: string; integerKey?: string; probes: readonly { receiver: string; helper: string }[]; body: readonly Statement[] }
    array?: { sourceName: string; slotName: string; missing: Expression }
    body: readonly Statement[]
  }

export type Statement = StatementBody & { source?: SourcePosition }

export function name(text: string): Expression {
  return { kind: 'name', text }
}

export function call(callee: Expression, args: readonly Expression[]): Expression {
  return { kind: 'call', callee, args }
}

export function member(object: Expression, property: string): MemberValue {
  return { kind: 'member', object, property }
}
