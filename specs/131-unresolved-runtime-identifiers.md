# 131 · Unresolved runtime identifiers

| ID | Expected behavior |
| --- | --- |
| RI1 | TypeScript diagnostics continue to reject unresolved names when checking is enabled. |
| RI2 | With TypeScript checking suppressed, an evaluated unresolved identifier raises ReferenceError. A direct typeof probe returns the string undefined. |
| RI3 | A call or construction evaluates the unresolved target before arguments. A simple assignment evaluates its right-hand side before reporting the missing binding. |
