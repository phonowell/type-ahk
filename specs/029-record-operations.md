# 029 · Computed record keys and iteration

- Record literals support computed string and numeric keys and shallow spread. Each spread snapshots the source at its position. A later field overwrites an earlier field with the same key.
- Record element access supports computed keys. The `in` operator tests key presence, and `delete` removes a key. Reads of absent dynamic keys return undefined.
- `for…in` visits the receiver before its prototypes. At each level, canonical array indices come first in numeric order, followed by other strings in insertion order. It skips keys that are no longer present when reached. [Object prototypes](077-object-prototypes.md)
- `Object.keys`, `Object.values`, and `Object.entries` use own enumerable string keys in the same order. Plain records, arrays, and primitive values follow this rule. Getter calls during enumeration can remove or hide a later property before its value is read.

| ID | Expected behavior |
| --- | --- |
| R3 | A Node and Windows fixture compares computed records, querying and deleting keys, spreads and evaluation order. |
| R4 | The same fixture compares numeric key order, case-sensitive keys, and deleting a key during iteration. |
| R5 | A Windows fixture checks own enumeration order, excluding symbols, holes and inherited properties. |
