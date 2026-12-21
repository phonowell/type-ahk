# 022 · Branching and exceptions

- Switch cases use strict equality, including when the discriminant has a union type. The first matching case determines where execution enters the case block.

- `switch` evaluates its discriminant once. It evaluates matching primitive case expressions in source order, selects the first equal case, and falls through subsequent bodies until a break or other abrupt exit. A default can appear anywhere.
- Labeled `break` can exit an enclosing labeled statement. Labeled `continue` targets an enclosing labeled loop. Unlabeled `continue` inside a switch proceeds with the enclosing loop.
- `try`, `catch`, `finally`, and `throw` preserve native unwinding and cleanup. Catch receives thrown supported values and AutoHotkey runtime errors. Raw catch bindings may be rethrown. A TypeScript assertion can tell the compiler the runtime type of a catch binding.
- Direct calls and constructions for `Error`, `TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`, `EvalError`, and `URIError` preserve the error type, message and optional cause from an options record. The generated errors use AutoHotkey stack traces. `instanceof`, property access and `toString()` work for these errors.

| ID | Expected behavior |
| --- | --- |
| H3 | A Node and Windows fixture compares switch discriminant and case evaluation order, fallthrough past a default, and break or continue across nested statements. |
| H4 | The same fixture compares returning and continuing through finally, throwing and rethrowing strings, and catch without a binding. |
| H5 | A Windows fixture compares error identity, type, message, cause and string conversion across a throw and catch. |
| H6 | A return, break or continue leaving finally replaces a pending return, throw or jump. Evaluate return expressions once before cleanup. Preserve inner loops and labeled targets. |
