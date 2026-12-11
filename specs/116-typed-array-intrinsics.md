# 116 · Typed array constructor and prototype identity

| ID | Expected behavior |
| --- | --- |
| TAI1 | The eleven ECMAScript 2024 typed array constructors are stable function values with their standard names, lengths, and immutable `BYTES_PER_ELEMENT` properties. Construction through an alias uses the same element format, and a call without `new` throws `TypeError`. |
| TAI2 | The concrete constructors inherit one `from` and one `of` function. These functions use the concrete typed array constructor supplied as their receiver. |
| TAI3 | The concrete prototypes share the same typed array prototype. Its `buffer`, `byteLength`, `byteOffset`, and `length` accessors are reflective function values with standard descriptors and require a typed array receiver. |

| TAI4 | `from` and `of` accept a constructible receiver that returns an attached typed array of sufficient length. Iterable `from` collects the input before allocating and mapping, while its array-like path allocates before reading indexed values. |
| TAI5 | The shared abstract constructor throws when constructed. Calling its inherited `from` reads the input iterator getter before the attempted allocation. |
