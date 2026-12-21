# 101 · Global number functions and Math

| ID | Expected behavior |
| --- | --- |
| NM1 | Global isNaN and isFinite first coerce the input. Number.isNaN, Number.isFinite, Number.isInteger and Number.isSafeInteger accept only number values. |
| NM2 | parseInt and parseFloat consume the valid prefix, preserve signed zero, and handle invalid prefixes, radix conversion, hexadecimal prefixes and exponent overflow. Number.parseInt and Number.parseFloat share the implementation. |
| NM3 | Math exposes the standard constants, integer and floating-point operations, and trigonometric, logarithmic, exponential and hyperbolic functions. Windows tests exercise special values and signed zero. Approximate results use tolerances. |
| NM4 | The global numeric functions are first-class values. Saved references preserve their identity, name, length and coercion behavior. |

Number coercion rejects untrimmed non-ASCII and NUL units. parseFloat and parseInt stop at the first invalid unit, including isolated surrogates, while retaining the preceding numeric prefix.
