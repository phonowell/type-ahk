# 047 · Async generators and async iteration

- An async generator combines await and yield in its body. Its next, return and throw operations return promises and run in request order.
- Yield and explicit return unwrap their operands. A rejection at either point can be caught in the generator. Abrupt requests resume the suspended generator through its active catch and finally regions.
- Async yield delegation consumes compiled async generators, synchronous generators and arrays or strings. Delegated operations preserve the inner iterator result, pending return and error.
- For-await loops consume those same sources. An early exit waits for iterator closure. A loop body exception takes precedence over a closure exception.

| ID | Expected behavior |
| --- | --- |
| AG1 | A Windows fixture compares mixed await and yield, queued requests, rejection recovery, and delegated abrupt completion with Node.js. |
| AG2 | The same fixture compares async consumer ordering, sync source adaptation, and early exit and error precedence during closure. |
| AG3 | Delegation accepts dynamically typed operands for runtime iterator validation. An exception while evaluating the operand rejects the request before any iterator is acquired. |
| AG4 | Async generator objects expose `next`, `return`, `throw` and the async iterator method through dynamic property access. Borrowed request methods require an async generator receiver. |
| AG5 | An invalid iterator hook or result rejects with the ECMAScript error. Errors when reading delegated result properties resume the generator's active catch or finally region. |

[ECMAScript generator semantics](https://tc39.es/ecma262/2026/multipage/control-abstraction-objects.html#sec-asyncgenerator-abstract-operations)

Async-from-sync next and return preserve absence of the argument. Wrapping a yielded value that throws during PromiseResolve closes the unfinished iterator before rejecting. Async generator return rejects for a poisoned promise constructor even before start or after completion. When suspended at yield, the exception re-enters the generator's catch handler.

Async iteration awaits next exactly once, validating the fulfilled result as an object. Delegated async generator return awaits the sent value before looking up return and awaits completion when the method is absent.
