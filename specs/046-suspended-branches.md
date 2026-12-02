# 046 · Suspension in switch and labeled statements

- An async function or synchronous generator can suspend while evaluating a switch discriminant, case expression or clause body.
- Case expressions run in source order up to the first match. Fallthrough enters the next body directly. A default is a fallback after all case expressions have been checked.
- Direct block-scoped variable bindings are shared across switch clauses and recreated each time the switch is entered.
- A labeled statement can suspend in its body. Break exits the correct statement and runs any required cleanup. Continue preserves its enclosing loop target.

| ID | Expected behavior |
| --- | --- |
| Q12 | A Windows fixture compares awaited dispatch, default placement, lexical fallthrough and labeled cleanup with Node.js. |
| Z10 | The same fixture compares yields from case expressions and bodies and labeled exits from a nested switch. |
