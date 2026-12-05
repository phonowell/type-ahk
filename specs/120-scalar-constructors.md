# 120 · Number and Boolean constructors

| ID | Expected behavior |
| --- | --- |
| SC1 | A `Number` or `Boolean` reference preserves constructor identity. A call converts the argument to a primitive, and construction creates a boxed value with the corresponding prototype. |
| SC2 | Boxed values support `valueOf`, `toString`, prototype lookup and `instanceof`. Borrowed prototype methods check the receiver's type. |
| SC3 | The supported `Number` predicates, constants and parse functions are observable as properties. `Number.parseInt` and `Number.parseFloat` share their initial identities with the global functions. |
