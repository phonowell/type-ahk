# 011 · Loops and string templates

- `while` requires a boolean test. Unlabeled `break` and `continue` target the innermost loop. A return inside a loop returns from its enclosing TypeScript function.
- `for (const item of items)` and `for (let item of items)` iterate dense arrays. The compiler evaluates the iterable once and observes its current length at each step. Appends to that array can be visited in the same loop.
- Loop-local variables can be read and written in their own iteration. [Spec 053](053-loop-closures.md) covers closure capture.
- Untagged template literals support string substitutions and use TypeScript's cooked text. Number and boolean coercion, tagged templates, labels, generators and destructuring loop bindings are outside this milestone.
- Untagged templates stringify the actual primitive value. An array hole therefore interpolates as `undefined` even when the checker supplies the array's element type.

| ID | Expected behavior |
| --- | --- |
| F1 | A Node and Windows fixture compares nested loops, break, continue, appending during iteration, return from a loop, and string-template escaping. |
| F2 | Substituting a value outside the supported primitive model produces a diagnostic at the TypeScript reference. [Primitive conversions](028-value-operators.md) |
| F3 | The workspace example uses array iteration to search the catalog and open only the selected workspace. |
