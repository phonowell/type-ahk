# 007 · Records

Object literals with required data fields create case-sensitive AutoHotkey Maps. Type aliases and interfaces describe their shape. Records can hold primitive values, arrays and other records, and can themselves appear in arrays.

- Declare fields using identifiers, string literals or shorthand. Field initializers evaluate in source order. Assigning, passing or returning a record preserves its reference.
- Use dot access or a string literal in brackets to read a declared field. Statement-form assignment updates that field through every alias. TypeScript enforces readonly constraints.
- The record model covers data fields and reserves `__proto__` for prototype semantics. Later milestones cover optional fields, classes, computed keys, spread and dynamic index signatures. [Nullish values](023-nullish-values.md) · [Classes](026-classes.md) · [Record operations](029-record-operations.md)

| ID | Expected behavior |
| --- | --- |
| R1 | A collection of nested records runs with equivalent results on Windows and Node. A record retains both `title` and `Title`. Writes through an alias are visible to the original reference. |
| R2 | Prototype members and unsupported declarations produce TypeScript source diagnostics. |
| R3 | The workspace launcher uses an array of typed records for the default catalog. Adding a catalog entry needs only the app and layout data. |
