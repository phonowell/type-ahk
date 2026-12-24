export type NumericExpression =
  | { kind: 'constant'; value: number }
  | { kind: 'slot'; index: number }
  | { kind: 'byte' | 'double-element'; view: number; index: NumericExpression }
  | { kind: 'negative'; value: NumericExpression }
  | { kind: 'arithmetic'; operation: '+' | '-' | '*' | '/'; left: NumericExpression; right: NumericExpression }

export type NumericCondition =
  | { kind: 'compare'; operation: '<' | '<=' | '>' | '>=' | '==' | '!='; left: NumericExpression; right: NumericExpression }
  | { kind: 'not'; value: NumericCondition }
  | { kind: 'and' | 'or'; left: NumericCondition; right: NumericCondition }
  | { kind: 'boolean'; value: boolean }

export type NumericStatement =
  | { kind: 'store'; index: number; value: NumericExpression }
  | { kind: 'return'; value: NumericExpression }
  | { kind: 'if'; test: NumericCondition; yes: NumericStatement[]; no: NumericStatement[] }
  | { kind: 'loop'; test: NumericCondition; body: NumericStatement[]; step: NumericStatement[] }
  | { kind: 'break' | 'continue' }

export interface NumericFunction {
  readonly slots: number
  readonly parameters: readonly { kind: 'number' | 'bytes' | 'sequence'; index: number }[]
  readonly body: NumericStatement[]
  readonly entryBinding: string
  readonly frameBinding: string
}
