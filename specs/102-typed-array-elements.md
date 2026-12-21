# 102 · Typed array element formats

| ID | Expected behavior |
| --- | --- |
| TA1 | The eleven ES2024 typed array constructors use their required element size and numeric conversion over a fixed buffer. Constructors accept lengths, iterable and array-like sources, and aligned buffer views. Numeric views reject BigInt sources and BigInt views reject numeric typed-array sources. |
| TA2 | Fixed typed array views expose buffer, length, byte length, byte offset and bytes per element. Indexed access, at, iteration, set, slice and subarray preserve element types and view sharing. Same-format overlapping writes use an overlap-safe byte move. |
| TA3 | DataView reads and writes signed and unsigned 64-bit BigInt values with exact modulo conversion and either byte order. ArrayBuffer.isView distinguishes buffer objects from typed arrays and DataView. |
| TA4 | Fixed typed arrays support callback traversal, searches, reductions, joining, filling, overlapping copyWithin, reversal, replacement and stable sorting. Callbacks receive the original view. Copies preserve the element format. Default sorting orders numerically, distinguishes signed zero, and places NaN last. |

Resizable and detached buffer semantics are tracked in the compatibility inventory. This spec uses fixed buffers.

A canonical numeric key stops prototype lookup at a typed array even for an invalid index. An invalid index write converts the value only when the typed array is itself the receiver.

Indexed writes inside typed array subclass constructors use the underlying view and element conversion.

Dense numeric construction preserves negative zero in floating types and retains per-element coercion for non-numeric inputs.
