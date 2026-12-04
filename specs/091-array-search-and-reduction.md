# 091 · Array search and reduction

Arrays support `at`, `reduce`, `reduceRight`, `some`, `every`, `findIndex`, `findLast`, `findLastIndex`, `includes`, `indexOf`, `lastIndexOf`, `join`, `flat` and `flatMap`. Calls through a statically known array and through `any` share the runtime implementation. Methods are accessible through dot access and literal bracket access where the compiler supports array member calls.

Callback-based methods capture the starting length. `reduce`, `reduceRight`, `some`, and `every` skip absent indices. The find methods visit them as `undefined`. The reducer takes an initial value when one was supplied, including explicit `undefined`. An empty reduction without an initial value throws `TypeError`. Callback arguments use zero-based indices and preserve the original array identity.

`includes` uses SameValueZero and observes holes as `undefined`. `indexOf` and `lastIndexOf` use strict equality and skip holes. `at` interprets a negative index relative to the end and returns `undefined` for a missing index. The search methods accept ECMAScript relative start indices.

`join` coerces its separator once, treats holes and nullish items as empty, and uses comma separation for nested arrays. Cyclic references produce an empty field. `flat` recursively copies present indices to the requested depth. `flatMap` flattens returned arrays by one level and skips holes in both the source and the returned arrays. The flattening methods produce ordinary arrays.

| ID | Expected behavior |
| --- | --- |
| AS1 | Windows compares reductions, search results, callback order, sparse indices, mutation during reduction, exceptions and reads through `any` with the same Node.js fixture. |
| AS2 | The same fixture compares sparse and cyclic joins, nested flattening and callback flattening. |
