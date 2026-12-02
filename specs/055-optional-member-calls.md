# 055 · Optional member calls

- An optional call through a record or class member reads the callable once and preserves the receiver. Computed record keys and class members with literal keys follow the same call rules.
- Optional receiver access and optional calls can be combined. Nullish checks skip subsequent parts of the chain, including awaited arguments. Parentheses end the access chain while preserving the receiver for an optional call.
- Optional calls on supported array methods use the corresponding array operation.

| ID | Expected behavior |
| --- | --- |
| OC1 | A Windows fixture compares receiver binding, optional getters, computed keys and skipped arguments with Node.js. |
| OC2 | The same fixture checks optional class calls, parenthesized calls, and suspension in call arguments. |
