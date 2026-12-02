# 039 · Await in synchronous loop forms

- Async functions can suspend in the bodies of `for`, `while` and `do…while`, and in a direct await used as a loop condition or `for` increment. A `for` initializer can be a declaration with one direct await or a direct await expression.
- A suspended iteration retains its local values. Break and continue target the same loops as in JavaScript, including labeled jumps. Continue runs the `for` increment or `do…while` condition before the next iteration.
- The synchronous parts of a loop run in the current async job. Only an await yields to queued jobs. An await rejection stops the loop and rejects the outer promise.

| ID | Expected behavior |
| --- | --- |
| Q5 | A Windows fixture compares initializer, condition, body and increment order for all three forms and checks local values across suspension. |
| Q6 | The same fixture compares nested and labeled jumps, long synchronous stretches, and rejection from a suspended loop. |
