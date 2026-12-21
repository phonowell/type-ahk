# 007 · Records

Object literals with required data fields create case-sensitive AutoHotkey Maps. Type aliases and interfaces describe their shape. Records can hold primitive values, arrays and other records, and can themselves appear in arrays.

- Declare fields using identifiers, string literals or shorthand. Field initializers evaluate in source order. Assigning, passing or returning a record preserves its reference.
- Use dot access or a string literal in brackets to read a declared field. Statement-form assignment updates that field through every alias. TypeScript enforces readonly constraints.
- Later milestones cover optional fields, classes, computed keys, spread, dynamic index signatures and record prototype chains. [Nullish values](023-nullish-values.md) · [Classes](026-classes.md) · [Record operations](029-record-operations.md) · [Object prototypes](077-object-prototypes.md)

| ID | Expected behavior |
| --- | --- |
| R1 | A collection of nested records runs with equivalent results on Windows and Node. A record retains both `title` and `Title`. Writes through an alias are visible to the original reference. |
| R2 | Unsupported object operations produce TypeScript source diagnostics. |
| R3 | The workspace launcher uses an array of typed records for the default catalog. Adding a catalog entry needs only the app and layout data. |
| R4 | A value typed Object may be a boxed primitive. Use ordinary dynamic reads, writes and calls. A global script array replaced with a record must expose its current indexed properties and length. |

Record calls read the member before evaluating arguments and check callability after the arguments. Missing methods throw TypeError.
Quoted string keys can contain a NUL code unit.
