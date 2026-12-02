# 057 · User-defined iterator protocols

- Records and classes can provide `Symbol.iterator` or `Symbol.asyncIterator`. Traversal calls the iterator factory with its receiver and retains the returned iterator's next method.
- For-of uses the synchronous protocol. For-await prefers the async protocol and can adapt synchronous iterators. Generator delegation uses the corresponding protocol.
- Completion uses the iterator result's done and value fields. Early exit invokes return when present. A body exception takes precedence over an exception raised during closure.
- [060 Iterator result objects](060-iterator-result-objects.md) defines class results and accessor behavior.
- Protocol keys on records are distinct from string keys. String-key enumeration excludes them.

| ID | Expected behavior |
| --- | --- |
| IP1 | A Windows fixture compares synchronous iteration, record and class receivers, cached next methods, and early closure with Node.js. |
| IP2 | The same fixture compares asynchronous iteration, synchronous fallback and delegation. |

[ECMAScript iteration operations](https://tc39.es/ecma262/2026/multipage/abstract-operations.html#sec-operations-on-iterator-objects)
