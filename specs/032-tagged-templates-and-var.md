# 032 · Tagged templates and var bindings

- A tagged template passes cooked segments, the raw segments and substitutions to the tag in source order. Each site reuses the same template array. `String.raw` uses its raw segments.
- `var` bindings are initialized to undefined at function or module entry. The initializer executes only where written. A later declaration without an initializer preserves the current value. Closures share the function's variable, including in loops.

| ID | Expected behavior |
| --- | --- |
| X1 | A Node and Windows fixture compares cooked and raw escapes, tag identity across repeated calls, and substitution order. |
| X2 | The same fixture compares block visibility, hoisted initialization, redeclaration and closure capture of a loop variable. |
