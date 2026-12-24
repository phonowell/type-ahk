export const arrayMutationMethods = {
  shift: 'ts_runtime_arrayShift',
  unshift: 'ts_runtime_arrayUnshift',
  splice: 'ts_runtime_arraySplice',
  toSpliced: 'ts_runtime_arrayToSpliced',
  reverse: 'ts_runtime_arrayReverse',
  toReversed: 'ts_runtime_arrayToReversed',
  with: 'ts_runtime_arrayWith',
  fill: 'ts_runtime_arrayFill',
  copyWithin: 'ts_runtime_arrayCopyWithin',
} as const

export const arrayMethods: Readonly<Partial<Record<string, string>>> = {
  ...arrayMutationMethods,
  at: 'ts_runtime_arrayAtIndex',
  concat: 'ts_runtime_arrayAppend',
  every: 'ts_runtime_arrayEvery',
  find: 'ts_runtime_arrayFind',
  findIndex: 'ts_runtime_arrayFindIndex',
  findLast: 'ts_runtime_arrayFindLast',
  findLastIndex: 'ts_runtime_arrayFindLastIndex',
  flat: 'ts_runtime_arrayFlat',
  flatMap: 'ts_runtime_arrayFlatMap',
  forEach: 'ts_runtime_arrayEach',
  filter: 'ts_runtime_arrayFilter',
  map: 'ts_runtime_arrayMap',
  includes: 'ts_runtime_arrayIncludes',
  indexOf: 'ts_runtime_arrayIndexOf',
  join: 'ts_runtime_arrayJoin',
  lastIndexOf: 'ts_runtime_arrayLastIndexOf',
  pop: 'ts_runtime_arrayPop',
  reduce: 'ts_runtime_arrayReduce',
  reduceRight: 'ts_runtime_arrayReduceRight',
  slice: 'ts_runtime_arraySlice',
  some: 'ts_runtime_arraySome',
  sort: 'ts_runtime_arraySort',
  toSorted: 'ts_runtime_arrayToSorted',
}

export const arrayPrototypeMethods: Readonly<Partial<Record<string, string>>> = {
  ...arrayMethods, push: 'ts_runtime_arrayPush', toLocaleString: 'ts_runtime_arrayLocaleString',
}
