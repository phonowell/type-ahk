# 048 · Resource disposal across suspension

- Async functions and async generators can register compiled class resources with `await using`. The compiler uses `Symbol.asyncDispose` when available and otherwise adapts `Symbol.dispose`.
- The block registers each resource as its initializer succeeds. Cleanup runs in reverse order on fallthrough, return, throw and labeled exits. A synchronous `using` resource remains registered when its block suspends.
- Cleanup awaits asynchronous disposal before the next older resource or the caller proceeds. A synchronous fallback ignores its return value. Disposal failures take precedence over pending returns and jumps. A new disposal failure suppresses any earlier error.

| ID | Expected behavior |
| --- | --- |
| AD1 | A Windows fixture compares acquisition, cleanup order, async fallback and return through cleanup with Node.js. |
| AD2 | The same fixture compares a failing initializer, suppressed errors, labeled exits and async generator closure. |
