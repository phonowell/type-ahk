# ECMAScript runtime coverage

[中文](runtime-coverage.zh.md)

The strict TypeScript conformance corpus measures compilation. The Windows runtime suite compares the same scenarios compiled by type-ahk and executed by Node.js, including sparse arrays, callback mutations, UTF-16 strings, binary views and exceptions. [Syntax coverage](syntax-coverage.md) · [Windows differential suite](../test/windows.js)

| Family | Covered behavior | Gaps identified in the audit |
| --- | --- | --- |
| Array | Construction, indexing, mutation, iteration, mapping, filtering, search, reduction, predicates, joining, flattening, stable `sort` and `toSorted` | Remaining copying mutations such as `toSpliced` |
| Map and Set | Lookup, mutation, SameValueZero keys, iteration and `forEach` | Set algebra such as `union` and `intersection` |
| String | UTF-16 indexing and slicing, searching, trimming, casing, repetition, padding, `split`, `replaceAll` and regular expression operations | Unicode normalization and custom split or replacement protocols |
| Binary data | Fixed-length `ArrayBuffer` and `SharedArrayBuffer`; `Uint8Array` construction, indexing, overlapping copies, views, slices and iteration; fixed-buffer `DataView` with integer and floating-point accessors | Float16 and BigInt DataView access, other typed arrays, resizable buffers and atomics |
| Object and JSON | Property descriptors, prototypes, enumeration, static JSON modules, `JSON.parse` and `JSON.stringify` | JSON reviver source-text context and runtime-created NUL property keys |
| Numbers, dates and Intl | Numeric conversion, number formatting, a subset of Math, Date UTC and ISO operations, selected Intl APIs | Wider Math and Intl coverage |

The embedded JavaScript engine supplies ECMAScript APIs to bundled JavaScript packages. The synchronous interface and its transferable values are specified independently from the TypeScript runtime. [JavaScript package spec](../specs/093-embedded-javascript-packages.md)
