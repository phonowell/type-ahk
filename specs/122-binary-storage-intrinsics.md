# 122 · Binary storage constructors

| ID | Expected behavior |
| --- | --- |
| BS1 | `ArrayBuffer`, `SharedArrayBuffer` and `DataView` have stable constructor identity and reject calls without `new`. Aliases and `Reflect.construct` allocate the existing native storage and view types. |
| BS2 | The constructors expose `name`, `length`, `prototype`, and their standard `isView` or species properties. Each instance resolves to the corresponding prototype. |
| BS3 | Prototype getters and methods are observable as values. Borrowed methods check the receiver brand and use the same storage operations as direct calls. |

Buffer species overrides and subclass allocation remain outside this milestone.
