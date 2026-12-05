# 121 · Symbol function and prototype

| ID | Expected behavior |
| --- | --- |
| SI1 | `Symbol` is a stable callable value. Calls create symbols and the value rejects construction. All supported well-known symbols expose immutable, nonenumerable descriptors. |
| SI2 | The global registry uses the same `for` and `keyFor` methods through the standard variable or an alias. |
| SI3 | The Symbol prototype exposes `valueOf`, `toString`, `description` and `[Symbol.toPrimitive]` as observable method or accessor properties. The operations check the receiver and accept a symbol primitive or boxed symbol. |
