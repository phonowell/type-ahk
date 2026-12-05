# 025 · Destructuring

- Array and record patterns support renaming, nesting, defaults, skipped array positions, and rest. Missing elements and absent fields supply undefined. A default runs only for undefined.
- Binding patterns work in declarations, parameters, catch clauses and dense array loops. Assignment patterns supply their right-hand side as the expression result.
- The source expression runs once. Keys, reads, defaults and writes run in pattern order. Rest creates a fresh array or record.
- Array patterns follow [059 Iterable destructuring](059-iterable-destructuring.md).
- Defaults, keys and assignment references follow [073 Suspension in destructuring](073-suspended-destructuring.md) when they contain `await` or `yield`.

| ID | Expected behavior |
| --- | --- |
| D3 | A Node and Windows fixture compares nested declarations, skipped elements, rename, defaults and rest, including null and missing values. |
| D4 | The same fixture compares destructuring assignment, parameters, and loop bindings. |
| D5 | Object patterns reject null and undefined, including empty patterns. Named properties use normal property lookup. Rest copies own enumerable keys, including symbols, after excluding keys already selected by the pattern. |
