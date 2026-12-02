# 069 · Abstract equality

`==` and `!=` apply JavaScript's abstract equality rules to represented values. The operands are evaluated from left to right before any conversions run. Null and undefined compare equal to each other. Boolean operands convert to numbers. String comparisons against numbers accept decimal and radix-prefixed numeric text. Comparisons against BigInt accept integer text or an exactly equal integral number.

When comparing an object with a non-nullish primitive, the runtime uses `Symbol.toPrimitive` if present and otherwise tries `valueOf` and `toString` in order. These methods receive the original object. Object-to-object comparisons use identity. Strict equality bypasses coercion.

| ID | Expected behavior |
| --- | --- |
| EQ1 | A differential fixture checks strict and abstract equality over strings, numbers, booleans, nullish values and BigInt. |
| EQ2 | The same fixture checks record and class conversion methods, array conversion, and order of operand evaluation and coercion. |

[ECMAScript abstract equality](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-islooselyequal)
