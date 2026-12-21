# 128 · Array properties and generic methods

| ID | Expected behavior |
| --- | --- |
| AG1 | Typed and dynamic array subscripts use JavaScript property access. Missing properties read as undefined. Writing a valid array index extends length and preserves holes. Negative and fractional keys and named properties are ordinary properties. Named method calls retain the array receiver. |
| AG2 | Array callback methods read length once from an array-like receiver and inspect each property when reached. Search predicates visit holes as undefined. Mapping, filtering, folding and quantification skip absent indices. Callbacks receive the receiver and applicable this argument. |
| AG3 | Array prototype exposes stable callable callback and iterator methods. Borrowed methods accept array-like objects. Array iterators read the current length and stay complete after exhaustion. |
| AG4 | The search, slice and Array.from fallback paths accept array-like receivers and use the same property reads. Ordinary prototype properties can supply values for array holes. |
| AG5 | When a callback deletes an index, defines a getter or shrinks the array, later visits observe those changes. A present index with value undefined still invokes the callback. The initial length bounds the visits even when a callback adds elements. |

Array species allocation and exotic-object descriptor mutation are covered separately.

[ECMAScript 2024 indexed collections](https://tc39.es/ecma262/2024/multipage/indexed-collections.html)

Array.prototype.toLocaleString snapshots length, invokes each non-nullish element's current method with its original receiver and forwards locale options. Generic array iterators check typed-array bounds on each next before exhaustion. Object.prototype.toString determines array identity before observing a proxy's tag. Array.prototype.flat has length zero. toSpliced rejects unsafe integer lengths before array allocation.
