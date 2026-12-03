# 087 · Fixed-length SharedArrayBuffer

- The constructor allocates a zero-filled, fixed-length byte buffer. The length uses integer conversion. Negative indices, infinite lengths and lengths outside the safe integer range throw `RangeError`.
- `byteLength` reports the number of bytes. `slice` copies a clamped range to a distinct buffer. Negative positions count from the end.
- Direct instances expose the standard `Symbol.toStringTag`. The built-in `Symbol.species` refers to the constructor. The compiler currently exposes byte storage inside one script. Views, Atomics, cross-worker sharing and custom species require additional runtime support.

| ID | Expected behavior |
| --- | --- |
| SB1 | The sparse-arrays fixture compares length conversion, slice ranges, identity, tags and invalid-length errors on Windows. |
