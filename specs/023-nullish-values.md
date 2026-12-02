# 023 · Nullish values and optional access

- `null` and `undefined` are distinct values. Strict equality distinguishes them, and comparisons to either literal with `==` and `!=` match both. Nullish coalescing evaluates its fallback only for these two values.
- Optional property reads, element reads, and function calls evaluate their base once. The first nullish guard skips the rest of the chain, including computed keys and call arguments. Parentheses end the chain.
- Optional receivers work with supported array methods and record methods. The receiver remains available to the method.
- Reading an absent optional record field yields `undefined`. A declaration without an initializer starts with `undefined` when its type admits it. A non-null assertion is erased.

| ID | Expected behavior |
| --- | --- |
| U1 | A Node and Windows fixture compares strict null and undefined identity, nullish fallback side effects, and absent optional fields. |
| U2 | The same fixture compares continuous optional chains, computed keys, and arguments that are skipped on a nullish base. |
