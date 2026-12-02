# 007 · Records

Object literals with required data fields create case-sensitive AutoHotkey Maps. Type aliases and interfaces describe their shape. Records can hold primitive values, arrays and other records, and can themselves appear in arrays.

- Declare fields using identifiers, string literals or shorthand. Field initializers evaluate in source order. Assigning, passing or returning a record preserves its reference.
- Use dot access or a string literal in brackets to read a declared field. Statement-form assignment updates that field through every alias. TypeScript enforces readonly constraints.
- The model covers data fields. Prototypes, `__proto__`, classes, methods, getters, setters, optional fields, computed keys, spread and dynamic index signatures are outside this milestone.

| ID | Expected behavior |
| --- | --- |
| R1 | A collection of nested records runs with equivalent results on Windows and Node. A record retains both `title` and `Title`. Writes through an alias are visible to the original reference. |
| R2 | Prototype members and unsupported declarations produce TypeScript source diagnostics. |
| R3 | The workspace launcher uses an array of typed records for the default catalog. Adding a catalog entry needs only the app and layout data. |
