# 056 · BigInt bitwise operations

- The complement, AND, OR and XOR operators use signed two's-complement semantics at arbitrary integer widths.
- Signed left and right shifts accept BigInt counts. Negative counts reverse the direction and right shifts sign-extend. Unsigned right shifts produce a diagnostic.
- Compound bitwise assignments retain the normal assignment evaluation order and return the assigned BigInt.

| ID | Expected behavior |
| --- | --- |
| BI3 | The Windows fixture compares operations above 64 bits, negative operands, signed shifts and compound bitwise assignments with Node.js. |
