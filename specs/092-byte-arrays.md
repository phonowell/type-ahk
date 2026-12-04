# 092 · Byte arrays and fixed-length buffers

`ArrayBuffer` and `SharedArrayBuffer` allocate fixed-length zero-filled storage. `Uint8Array` accepts a length, an iterable or array-like source, or a buffer with an optional byte offset and length. Buffer views share storage. Constructing from another view copies its bytes. The buffer and the view have distinct identities.

- `length`, `byteLength`, `byteOffset`, and `buffer` expose the view's bounds and backing storage. Numeric element access uses zero-based indices. An out-of-bounds read yields `undefined`, and an out-of-bounds write leaves storage unchanged.
- Assignment converts a value to an unsigned byte with ECMAScript truncation and wrapping. `set` preserves the original source bytes when views overlap. Array-like sources are read in index order. Invalid view bounds or `set` offsets throw `RangeError`.
- `slice` copies bytes and `subarray` shares them. `at`, default iteration, `keys`, `values`, and `entries` are supported.
- The fixed-length buffer profile uses storage local to one AHK script. Resizable buffers, Atomics, other typed array widths, and cross-worker sharing require runtime support beyond this spec.

| ID | Expected behavior |
| --- | --- |
| BA1 | Node.js and Windows AutoHotkey agree on byte coercion, overlapping `set`, index access, copying, shared views, iteration, and range errors. |
