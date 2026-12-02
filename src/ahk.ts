import type { SourcePosition } from './diagnostic.js'

export type Expression =
  | { kind: 'name'; text: string }
  | { kind: 'string'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'unary'; operator: '!' | '+' | '-'; operand: Expression }
  | { kind: 'binary'; operator: BinaryOperator; left: Expression; right: Expression }
  | { kind: 'conditional'; test: Expression; yes: Expression; no: Expression }
  | { kind: 'sequence'; first: Expression; last: Expression }
  | { kind: 'assign-value'; name: string; value: Expression }
  | { kind: 'indexed-write'; target: IndexedValue; value: Expression }
  | { kind: 'update'; name: string; operator: '++' | '--'; prefix: boolean }
  | { kind: 'call'; callee: Expression; args: readonly Expression[] }
  | { kind: 'spread'; value: Expression }
  | { kind: 'array'; elements: readonly Expression[] }
  | { kind: 'record'; fields: readonly { key: string; value: Expression }[] }
  | { kind: 'member'; object: Expression; property: string }
  | IndexedValue
  | { kind: 'bind'; name: string }

export interface IndexedValue {
  kind: 'indexed'
  object: Expression
  index: Expression
}

export type RuntimeFunction = 'arrayGet' | 'arraySet' | 'arrayPush' | 'arrayEach' | 'arrayMap' | 'arrayFilter'
  | 'null' | 'undefined' | 'isNullish' | 'strictEqual' | 'optionalField'
  | 'arrayConcat' | 'arraySnapshot'
  | 'arrayAt' | 'arrayRest' | 'objectRest'

export type BinaryOperator =
  | '+' | '-' | '*' | '/' | '**' | '.' | '==' | '!==' | '<' | '<=' | '>' | '>=' | '&&' | '||'

export interface FunctionDeclaration {
  kind: 'function'
  name: string
  parameters: readonly { name: string; optional?: boolean }[]
  rest?: string
  globals: readonly string[]
  body: readonly Statement[]
  source?: SourcePosition
}

export interface Script {
  includes: readonly string[]
  statements: readonly Statement[]
  runtime: ReadonlySet<RuntimeFunction>
}

type StatementBody =
  | FunctionDeclaration
  | { kind: 'declaration'; scope: 'local' | 'global'; name: string; value: Expression }
  | { kind: 'assignment'; name: string; value: Expression }
  | { kind: 'indexed-assignment'; target: IndexedValue; value: Expression }
  | { kind: 'expression'; expression: Expression }
  | { kind: 'return'; value?: Expression }
  | { kind: 'if'; test: Expression; then: readonly Statement[]; otherwise?: readonly Statement[] }
  | { kind: 'while'; test: Expression; body: readonly Statement[] }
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
    arrayName: string
    indexName: string
    itemName: string
    body: readonly Statement[]
  }

export type Statement = StatementBody & { source?: SourcePosition }

export function name(text: string): Expression {
  return { kind: 'name', text }
}

export function call(callee: Expression, args: readonly Expression[]): Expression {
  return { kind: 'call', callee, args }
}
