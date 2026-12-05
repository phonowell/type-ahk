# 070 · Relational comparison

`<`, `<=`, `>`, and `>=` evaluate their operands left to right and then convert objects to primitives, also left to right, using the number hint. Strings compare lexicographically by UTF-16 code unit. Other primitives compare numerically. Failed numeric conversions yield false for all four operators.

BigInt compares exactly against integer strings and finite numbers, including fractional numbers and values beyond the safe integer range. Oversized BigInts remain distinct from rounded numbers. Numeric text can represent positive or negative infinity for a comparison. [071 Number special values](071-number-special-values.md) defines the nonfinite values produced by arithmetic.

| ID | Expected behavior |
| --- | --- |
| RC4 | A differential fixture checks string ordering including empty strings, embedded NUL, lone and paired surrogates, prefix order and strings returned by object coercion. It covers numeric text, nullish values, booleans and unordered comparisons. |
| RC5 | The same fixture checks mixed numeric precision and left-to-right evaluation and coercion for all four operators. |

[ECMAScript relational comparison](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-islessthan)
