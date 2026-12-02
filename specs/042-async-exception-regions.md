# 042 · Exception handling across await

- An async function can await in the body, catch clause or finally block of a try statement.
- A rejected await is thrown at its suspension point. An enclosing catch receives that value just as it receives a synchronous throw in the same region.
- Finally runs once when control exits its protected region. A pending return value, exception or labeled jump is preserved across an await in finally. A return or exception from finally overrides the pending completion.
- Nested regions unwind from the inside out. A jump that stays within a region leaves its cleanup pending.

| ID | Expected behavior |
| --- | --- |
| Q8 | A Windows fixture compares recovery from rejected awaits, exceptions thrown after resumption, and nested try/catch/finally ordering with Node.js. |
| Q9 | The same fixture checks return value timing, rejection and return overrides, and labeled breaks and continues through suspended cleanup. |
