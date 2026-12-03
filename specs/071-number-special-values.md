# 071 · Number special values

Numbers use binary64 values, including NaN, infinities and signed zero. Number division, remainder and exponentiation produce the ECMAScript results for exceptional inputs and retain the sign of zero. Ordinary addition, subtraction and multiplication propagate those values and can overflow to infinity.

`NaN`, `Infinity`, `Number.NaN`, `Number.POSITIVE_INFINITY` and `Number.NEGATIVE_INFINITY` refer to their standard values. `Number.isNaN`, `Number.isFinite` and `Object.is` observe the differences between NaN, infinities and signed zero. Strict equality, abstract equality, relational comparisons, truthiness, primitive string conversion and bitwise conversion handle those values.

`Number.MAX_VALUE`, `Number.MIN_VALUE`, `Number.EPSILON` and the safe integer bounds use the standard binary64 values. `toFixed` and `toExponential` with an explicit precision round the stored binary64 value and accept 0 through 100 fractional digits. `toExponential()` uses the shortest numeric representation and writes it in scientific notation.

The runtime supports direct calls to `Math.abs`, `floor`, `ceil`, `trunc`, `round`, `sqrt`, `sin`, `cos`, `tan` and `random`. Random values are in the half-open interval [0, 1).

| ID | Expected behavior |
| --- | --- |
| NS1 | A differential fixture compares exceptional division, remainder, exponentiation and overflow. |
| NS2 | The fixture checks equality, ordering, predicates, truthiness, string and bitwise conversion. |
| NS3 | The fixture compares formatting for ties, nonfinite values, subnormals, 100-digit precision and receiver evaluation order. It also checks rounding, signed zero and the random number interval. |

[ECMAScript Number operations](https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-number-type)
