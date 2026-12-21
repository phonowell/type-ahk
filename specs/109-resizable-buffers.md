# 109 · Resizable buffers and view bounds

| ID | Expected behavior |
| --- | --- |
| RB1 | An ArrayBuffer with a maximum byte length may shrink or grow up to that limit. Growing exposes zeroed bytes. A growable SharedArrayBuffer cannot shrink. |
| RB2 | Transfer copies retained bytes, zeroes any new portion, then detaches the source. The result preserves the resize limit unless a fixed-length transfer was requested. |
| RB3 | Length-tracking typed arrays and DataViews follow buffer size changes. Shrinking can make a fixed view out of bounds, and growing can restore it. A detached source stays detached. |
| RB4 | Out-of-bounds integer-indexed typed-array reads yield undefined and writes preserve the backing storage. View methods requiring valid bounds throw TypeError on invalid DataViews. DataView byteLength and byteOffset return zero when the view is detached or out of bounds, as ECMAScript specifies; Node.js 26 throws TypeError for these metadata reads, so the differential fixture only compares data access and a fixed expectation covers the standard result. |
| RB5 | Typed-array operations use the initial length for relative indices. A coercion that changes bounds is observed at each method's specified validation point. copyWithin can complete an empty copy, while fill rechecks bounds even for an empty range. Searches distinguish missing elements from undefined values. |
| RB6 | set obtains the array-like source length after validating the target and reads elements in order. Copies between views of the same element type preserve their byte representation. |
| RB7 | DataView byteLength and byteOffset return zero while the view is detached or out of bounds, and restore the stored offset and length when a resizable buffer grows back. |

This spec covers buffer operations within one AutoHotkey process. Agent and atomic operations remain in the compatibility inventory.

Typed-array searches on empty views return before coercing fromIndex. Same-type slice copies bytes forward even if a species result overlaps the input. Buffer capacities cannot exceed the process address space. Own buffer metadata descriptors take precedence over inherited native getters. Dense array snapshots require the original iterator and next operations.

Views whose index set can change with buffer size reject preventExtensions, including empty views. Reflect returns false and Object integrity operations throw.

Buffer constructors compare the converted length and maximum before reading newTarget.prototype. User coercions run once.

DataView validates initial offsets and lengths before newTarget prototype access, then rechecks storage after observable prototype reads without repeating argument coercion.
