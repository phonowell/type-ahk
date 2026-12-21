# 029 · Computed record keys and iteration

- Computed record and class keys coerce dynamic values with the string hint and retain symbol identity. Record spread copies own enumerable string and symbol keys, calling each source getter at its position in the literal. A later field overwrites an earlier field with the same key.
- Array spread into a record copies existing indices. String primitives contribute their UTF-16 indexed characters. Index reads on an Object.assign result observe the target record even when a string source contributes a string intersection type. Nullish values, numeric and boolean primitives, symbols, and plain callable values contribute no fields.
- Class instance spread copies public own fields in initialization order, including inherited field declarations initialized on the instance and constructor parameter properties. Canonical array indices precede other strings, and symbols follow strings. It excludes prototype methods, accessors, and ECMAScript private fields. Spreading a class constructor copies its own static fields.
- Record element access supports computed keys. The `in` operator tests key presence, and `delete` removes a key. Reads of absent dynamic keys return undefined.
- Numeric index signatures admit canonical numeric keys. Records inherit a nonenumerable `hasOwnProperty` method from the default object prototype. It checks own keys on records, arrays and string primitives.
- `for…in` visits the receiver before its prototypes. At each level, canonical array indices come first in numeric order, followed by other strings in insertion order. It skips keys that are no longer present when reached. [Object prototypes](077-object-prototypes.md)
- `for…in` resolves dynamic inputs at runtime. Records enumerate their visible keys, arrays skip holes, and strings enumerate their UTF-16 indices. Nullish values and other primitives contribute no keys.
- `Object.keys`, `Object.values`, and `Object.entries` use own enumerable string keys in the same order. Plain records, arrays, and primitive values follow this rule. Getter calls during enumeration can remove or hide a later property before its value is read.

| ID | Expected behavior |
| --- | --- |
| R3 | A Node and Windows fixture compares computed records, querying and deleting keys, spreads and evaluation order. |
| R4 | The same fixture compares numeric key order, case-sensitive keys, and deleting a key during iteration. |
| R5 | A Windows fixture checks own enumeration order, excluding symbols, holes and inherited properties. |
| R6 | The record-operations fixture compares dynamic symbol keys, sparse array indices, conditional spreads and a getter that deletes a later property. |
| R7 | The same fixture compares class instance and constructor spreads, numeric index signatures, and record own-property checks with shadowed and inherited properties. |
