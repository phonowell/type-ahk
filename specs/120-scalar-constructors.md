# 120 · Number and Boolean constructors

| ID | Expected behavior |
| --- | --- |
| SC1 | A `Number` or `Boolean` reference preserves constructor identity. A call converts the argument to a primitive, and construction creates a boxed value with the corresponding prototype. |
| SC2 | Boxed values support `valueOf`, `toString`, prototype lookup and `instanceof`. Borrowed prototype methods check the receiver's type. Number formatting uses the default radix or radix 10, as specified in [055](055-optional-member-calls.md). |
| SC3 | The supported `Number` predicates, constants and parse functions are observable as properties. `Number.parseInt` and `Number.parseFloat` share their initial identities with the global functions. |
| SC4 | The Number and BigInt prototype methods for locale formatting accept their corresponding primitive and boxed values. An incompatible receiver throws `TypeError` before locale and option processing. |
