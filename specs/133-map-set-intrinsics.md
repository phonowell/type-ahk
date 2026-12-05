# 133 · Map and Set intrinsics

| ID | Expected behavior |
| --- | --- |
| KS1 | Standard `Map` and `Set` can be stored as values and constructed through aliases. Calling them without `new` throws `TypeError`. Their names, lengths, and prototype descriptors match the standard. |
| KS2 | Instances expose the same methods through typed and dynamic reads. Prototype methods and the size getter reject incompatible receivers. Calls supply `undefined` for omitted operands and ignore surplus operands. |
| KS3 | The iterator aliases share identity with `Map.prototype.entries` or `Set.prototype.values`. `constructor`, `Symbol.species`, and `Symbol.toStringTag` reflect the constructor and prototype identity. |
| KS4 | `Map.groupBy` can be stored and called as a value, producing an instance of the standard Map constructor. |

[ECMAScript 2024 Map and Set](https://tc39.es/ecma262/2024/multipage/keyed-collections.html)
