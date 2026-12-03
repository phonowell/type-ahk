# 011 · Loops and string templates

- `while` requires a boolean test. Unlabeled `break` and `continue` target the innermost loop. A return inside a loop returns from its enclosing TypeScript function.
- `for (const item of items)` and `for (let item of items)` iterate dense arrays. The compiler evaluates the iterable once and observes its current length at each step. Appends to that array can be visited in the same loop.
- Loop-local variables can be read and written in their own iteration. [Spec 053](053-loop-closures.md) covers closure capture.
- Untagged template literals use TypeScript's cooked text. Substitutions convert the actual runtime value with the string hint, including primitive conversion methods on objects and comma-separated array formatting. A read from an array hole interpolates as `undefined` even when the checker supplies the array's element type. Implicit symbol conversion throws `TypeError`.
- [String operations](086-string-operations.md) covers explicit conversion, indexing and methods.

| ID | Expected behavior |
| --- | --- |
| F1 | A Node and Windows fixture compares nested loops, break, continue, appending during iteration, return from a loop, and string-template escaping. |
| F2 | Function declaration, expression, arrow, and object method values preserve their source text through ordinary string coercion. The stored text retains TypeScript annotations and excludes module export prefixes. |
| F3 | The workspace example uses array iteration to search the catalog and open only the selected workspace. |
