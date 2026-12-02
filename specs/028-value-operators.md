# 028 · Value operators

- Conditions and logical operators use JavaScript truthiness. Logical expressions preserve the selected operand and skip the other operand when possible. Logical assignments take that same path before writing. Nullish assignment tests both nullish values.
- Bitwise operators use JavaScript's 32-bit integer conversion and mask the shift count. Unsigned right shift produces a nonnegative number.
- The compiler supports `typeof` over represented values. String addition and template substitutions convert supported primitives to text. A string's `length` counts UTF-16 code units. Non-string primitive interpolation includes numbers, booleans, null and undefined.
- String addition reads the left operand before evaluating the right operand, including when the right operand changes the same binding.
- See [069 Abstract equality](069-abstract-equality.md) for coercion in `==` and `!=`.
- See [070 Relational comparison](070-relational-comparison.md) for coercion and ordering in relational operators.
- See [072 Arithmetic coercion](072-arithmetic-coercion.md) for conversion in arithmetic operators.

| ID | Expected behavior |
| --- | --- |
| Y1 | A Node and Windows fixture compares truthiness, short circuit, and selecting or assigning the original operand. |
| Y2 | The same fixture compares signed and unsigned bitwise results, primitive string conversion, type names and string length. |
