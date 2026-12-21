export const errorConstructors: Readonly<Record<string, string>> = {
  Error: 'Error', EvalError: 'ts_runtime_EvalError', RangeError: 'ts_runtime_RangeError',
  ReferenceError: 'UnsetError', SyntaxError: 'ts_runtime_SyntaxError', TypeError: 'TypeError',
  SuppressedError: 'ts_runtime_SuppressedError',
  URIError: 'ts_runtime_URIError', AggregateError: 'ts_runtime_AggregateError',
}
