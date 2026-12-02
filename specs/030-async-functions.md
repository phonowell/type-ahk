# 030 · Async functions and await

- Async functions run synchronously until they reach an await. Code after an await resumes from the AutoHotkey timer queue. Return fulfills the result, and a thrown or awaited rejection rejects it.
- Direct await expressions in a function body can stand alone or supply a declaration, assignment or return. Promise values produced by the compiler support `then`, `catch`, `Promise.resolve`, and `Promise.reject`.
- Await resumes its continuation in FIFO order. AutoHotkey's timer resolution controls when the queue starts draining. A suspended continuation inside a nested control-flow expression or statement requires additional lowering.

| ID | Expected behavior |
| --- | --- |
| Q1 | A Windows fixture checks synchronous prefixes, two async functions resuming in order, and the value received after await. |
| Q2 | The same fixture checks returned promises, then callbacks, rejected awaits and catch recovery. |
