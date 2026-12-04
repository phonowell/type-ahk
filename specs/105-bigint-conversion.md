# 105 · BigInt construction and width conversion

| ID | Expected behavior |
| --- | --- |
| BC1 | `BigInt(value)` coerces primitives, accepting integer Number values without decimal rounding, booleans and valid integer text. It rejects fractional or nonfinite numbers with RangeError and invalid integer text with SyntaxError. |
| BC2 | `BigInt.asIntN` and `BigInt.asUintN` coerce the width first, then coerce the value without accepting Number inputs. The result uses modulo 2 to the requested width, with signed two's-complement interpretation for asIntN. |
| BC3 | BigInt typed array and DataView writes use the same conversion and modular arithmetic. |
