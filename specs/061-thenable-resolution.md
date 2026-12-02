# 061 · Thenable resolution

`await`, `Promise.resolve`, async returns and Promise reaction results adopt user-defined thenables. The runtime reads `then` once per resolution. An accessor exception rejects the Promise. An absent or non-callable property fulfills with the original object.

A callable `then` runs in the Promise job queue with the original receiver for record and class methods. The first resolve or reject call wins, including a resolve that adopts another pending thenable. Subsequent calls and exceptions raised after that first call have no effect. A Promise that resolves to itself rejects with a type error.

| ID | Expected behavior |
| --- | --- |
| TH1 | A differential fixture checks synchronous getter reads, deferred invocation, inherited class receiver binding and recursive resolution. |
| TH2 | The fixture checks rejection, first-call precedence, exceptions before and after that call, and non-callable `then`. |
| TH3 | Async returns and Promise reactions adopt thenables, and direct self-resolution rejects. |

[ECMAScript Promise resolving functions](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-createresolvingfunctions)
