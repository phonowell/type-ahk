export const keyedConstructors = new Set(['Map', 'Set', 'WeakMap', 'WeakSet'])

export const mapResolvers = [
  { key: 'clear', arity: 0, helper: 'mapClear', method: 'ts_runtime_KeyedStorage_Clear' },
  { key: 'get', arity: 1, helper: 'mapGet', method: 'ts_runtime_JSMap_Get' },
  { key: 'set', arity: 2, helper: 'mapSet', method: 'ts_runtime_KeyedStorage_Store' },
  { key: 'delete', arity: 1, helper: 'mapDelete', method: 'ts_runtime_KeyedStorage_Delete' },
] as const
