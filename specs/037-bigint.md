# 037 · BigInt literals and arithmetic

- Decimal, binary, octal and hexadecimal BigInt literals preserve their exact integer value. BigInt addition, subtraction, multiplication, division, remainder, exponentiation and ordered comparisons operate on arbitrary-length signed integers. Division truncates toward zero.
- Strict equality compares BigInt values. `typeof`, truthiness and string interpolation recognize BigInt as a distinct primitive. Division by zero and negative exponents throw. [Spec 056](056-bigint-bitwise.md) covers bitwise operators. Mixed number comparisons require additional lowering.

| ID | Expected behavior |
| --- | --- |
| BI1 | A Node and Windows fixture compares arithmetic above the range of a signed 64-bit integer and all literal bases. |
| BI2 | The same fixture compares negative division, remainder, equality, string conversion and truthiness. |

BigInt division and remainder by zero and negative exponents throw the ECMAScript RangeError.
