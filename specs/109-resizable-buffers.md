# 109 · Resizable buffers and view bounds

| ID | Expected behavior |
| --- | --- |
| RB1 | An ArrayBuffer with a maximum byte length may shrink or grow up to that limit. Growing exposes zeroed bytes. A growable SharedArrayBuffer cannot shrink. |
| RB2 | Transfer copies retained bytes, zeroes any new portion, then detaches the source. The result preserves the resize limit unless a fixed-length transfer was requested. |
| RB3 | Length-tracking typed arrays and DataViews follow buffer size changes. Shrinking can make a fixed view out of bounds, and growing can restore it. A detached source stays detached. |
| RB4 | Out-of-bounds integer-indexed typed-array reads yield undefined and writes preserve the backing storage. View methods requiring valid bounds, and metadata reads on invalid DataViews, throw TypeError. |
| RB5 | Typed-array operations use the initial length for relative indices. A coercion that changes bounds is observed at each method's specified validation point. copyWithin can complete an empty copy, while fill rechecks bounds even for an empty range. Searches distinguish missing elements from undefined values. |
| RB6 | set obtains the array-like source length after validating the target and reads elements in order. Copies between views of the same element type preserve their byte representation. |

This spec covers buffer operations within one AutoHotkey process. Agent and atomic operations remain in the compatibility inventory.
