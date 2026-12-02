# 022 · Branching and exceptions

- `switch` evaluates its discriminant once. It evaluates matching primitive case expressions in source order, selects the first equal case, and falls through subsequent bodies until a break or other abrupt exit. A default can appear anywhere.
- Labeled `break` can exit an enclosing labeled statement. Labeled `continue` targets an enclosing labeled loop. Unlabeled `continue` inside a switch proceeds with the enclosing loop.
- `try`, `catch`, `finally`, and `throw` preserve native unwinding and cleanup. Catch receives thrown supported values and AutoHotkey runtime errors. Raw catch bindings may be rethrown. A TypeScript assertion can tell the compiler the runtime type of a catch binding.

| ID | Expected behavior |
| --- | --- |
| H3 | A Node and Windows fixture compares switch discriminant and case evaluation order, fallthrough past a default, and break or continue across nested statements. |
| H4 | The same fixture compares returning and continuing through finally, throwing and rethrowing strings, and catch without a binding. |
