# 071 · Number special values

Numbers use binary64 values, including NaN, infinities and signed zero. Number division, remainder and exponentiation produce the ECMAScript results for exceptional inputs and retain the sign of zero. Ordinary addition, subtraction and multiplication propagate those values and can overflow to infinity.

`NaN`, `Infinity`, `Number.NaN`, `Number.POSITIVE_INFINITY` and `Number.NEGATIVE_INFINITY` refer to their standard values. `Number.isNaN`, `Number.isFinite` and `Object.is` observe the differences between NaN, infinities and signed zero. Strict equality, abstract equality, relational comparisons, truthiness, primitive string conversion and bitwise conversion handle those values.

| ID | Expected behavior |
| --- | --- |
| NS1 | A differential fixture compares exceptional division, remainder, exponentiation and overflow. |
| NS2 | The fixture checks equality, ordering, predicates, truthiness, string and bitwise conversion. |

[ECMAScript Number operations](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-number-type)
