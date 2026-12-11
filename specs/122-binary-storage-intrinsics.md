# 122 · Binary storage constructors

| ID | Expected behavior |
| --- | --- |
| BS1 | `ArrayBuffer`, `SharedArrayBuffer` and `DataView` have stable constructor identity and reject calls without `new`. Aliases and `Reflect.construct` allocate the existing native storage and view types. |
| BS2 | The constructors expose `name`, `length`, `prototype`, and their standard `isView` or species properties. Each instance resolves to the corresponding prototype. |
| BS3 | Prototype getters and methods are observable as values. Borrowed methods check the receiver brand and use the same storage operations as direct calls. |

| BS4 | Buffer slicing selects the result constructor through `Symbol.species`, checks its buffer brand and capacity, and copies the source bytes still available after construction. Transfer allocates through the standard constructor and detaches the source. |
