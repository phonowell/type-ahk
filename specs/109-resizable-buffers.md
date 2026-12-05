# 109 · Resizable buffers and view bounds

| ID | Expected behavior |
| --- | --- |
| RB1 | An ArrayBuffer with a maximum byte length may shrink or grow up to that limit. Growing exposes zeroed bytes. A growable SharedArrayBuffer cannot shrink. |
| RB2 | Transfer copies retained bytes, zeroes any new portion, then detaches the source. The result preserves the resize limit unless a fixed-length transfer was requested. |
| RB3 | Length-tracking typed arrays and DataViews follow buffer size changes. Shrinking can make a fixed view out of bounds, and growing can restore it. A detached source stays detached. |
| RB4 | Out-of-bounds integer-indexed typed-array reads yield undefined and writes preserve the backing storage. View methods requiring valid bounds, and metadata reads on invalid DataViews, throw TypeError. |

This spec covers buffer operations within one AutoHotkey process. Agent and atomic operations remain in the compatibility inventory.
