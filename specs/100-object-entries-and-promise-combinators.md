# 100 · Object entries and Promise combinators

| ID | Expected behavior |
| --- | --- |
| OP1 | Object.assign copies enumerable own string and symbol keys in property order, reads each source through its getter, and assigns through setters on the target. Own property names, symbols, and descriptor enumeration include nonenumerable own properties where specified. |
| OP2 | Object.fromEntries creates data properties from iterable pairs, including symbol keys and keys that shadow inherited members. Object.groupBy and Map.groupBy invoke the callback in iteration order and preserve input values within each group. |
| OP3 | Promise.race adopts the first fulfillment or rejection and leaves the empty input pending. Promise.any fulfills on the first fulfillment and rejects with an AggregateError in input order when no input fulfills. Promise.withResolvers returns the promise and resolving functions and accepts only the first call that resolves or rejects it. |
| OP4 | Resolving functions passed to executors and thenables, and internal element handlers passed by combinators, expose a configurable own length of 1 and an empty configurable own name. Length precedes name during own-key enumeration. |
| OP5 | When a resolver throws an unbound identifier in script code, evaluating the identifier raises ReferenceError at runtime. Promise.race closes the iterator and rejects with that error. |

Object operations use the property model in specs 077 through 080. Full descriptor enumeration uses ordinary records. Promise combinators operate on the standard runtime Promise constructor.
