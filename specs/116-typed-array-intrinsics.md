# 116 · Typed array constructor and prototype identity

| ID | Expected behavior |
| --- | --- |
| TAI1 | The eleven ECMAScript 2024 typed array constructors are stable function values with their standard names, lengths, and immutable `BYTES_PER_ELEMENT` properties. Construction through an alias uses the same element format, and a call without `new` throws `TypeError`. |
| TAI2 | The concrete constructors inherit one `from` and one `of` function. These functions use the concrete typed array constructor supplied as their receiver. |
| TAI3 | The concrete prototypes share the same typed array prototype. Its `buffer`, `byteLength`, `byteOffset`, and `length` accessors are reflective function values with standard descriptors and require a typed array receiver. |

The shared `from` and `of` functions support the standard concrete constructors. Generic construction with custom receivers and additional prototype reflection are tracked in the runtime coverage inventory.
