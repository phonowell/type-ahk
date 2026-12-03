# 006 · Dense arrays

TypeScript array literals create AutoHotkey v2 arrays. Arrays can be passed, returned, captured and aliased. The TypeScript checker handles readonly restrictions and element types.

- Dense literals contain values of a supported element type. Empty arrays require a usable contextual type for later reads and writes. Nested arrays are supported when their element types are supported.
- `items[index]` and statement-form `items[index] = value` use zero-based indexing. Indices must be whole numbers in `[0, length)`. A negative, fractional or out-of-range index throws an AHK `IndexError`. This gives a runtime diagnostic in place of JavaScript's `undefined` reads, sparse writes or custom properties. Append with `push`.
- `items.length` returns a number and `items.push(...)` appends values and returns the new length. The arguments to `push` are individual expressions.
- `forEach`, `map` and `filter` take a named function or an inline arrow. Each callback receives the current value, zero-based index and original array. Iteration snapshots the original length. It observes writes to existing elements and leaves later appends for a subsequent iteration. `filter` uses the truthiness of the callback result.
- `map` and `filter` return new arrays. Array equality, sparse literals, tuple types, spreading, destructuring, length assignment and other methods are outside this milestone.

| ID | Expected behavior |
| --- | --- |
| A1 | A fixture covers zero-based reads, writes, aliasing, nested arrays, empty arrays and push lengths. Its Windows result matches the same TypeScript run under Node. |
| A2 | The fixture compares callback indices, input identity through an observable mutation, mapped values and filtered order across AHK and Node. |
| A3 | Invalid indices fail at runtime. Unsupported array syntax and method forms produce diagnostics at the TypeScript source. |
