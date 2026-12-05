# 097 · Runtime data operations

The compiler lowers direct uses of the standard JSON API, string splitting and replacement, array sorting, and fixed-buffer DataView to AutoHotkey runtime helpers. The helpers are selected by usage and work from the CLI and offline compiler. JSON module imports continue to use their compile-time semantics.

| ID | Expected behavior |
| --- | --- |
| RD1 | JSON handles nested arrays and records, escaped UTF-16, strict syntax, number conversion, duplicate keys and ECMAScript property order. The parser visits the reviver bottom-up with its owning object as receiver. The serializer handles toJSON, replacer functions and key lists, indentation, undefined, nonfinite numbers and circular references. |
| RD2 | String split and replaceAll work with literal text and supported regular expressions. Literal split converts its limit before converting a non-string separator, including with a zero limit. Split honors its limit and includes captured separators. ReplaceAll supports substitution tokens, callable replacements and the global RegExp requirement. |
| RD3 | Array sort is stable and updates the original array. It skips holes when reading, writes sorted values first and restores holes at the end. ToSorted reads holes as undefined into a new dense array. Comparators return a numeric ordering and do not receive undefined elements. |
| RD4 | DataView shares storage with Uint8Array, honors offsets and view bounds, and reads and writes 8-, 16- and 32-bit integers and 32- and 64-bit floats in either byte order. The differential fixture covers unaligned reads and writes, signed integers and negative zero. It also decodes a binary file read by the generated AHK script. |
| RD5 | A packaged workspace configuration tool reads a local JSON file, filters and sorts its entries, and saves the updated configuration. An invocation after moving the EXE to a clean directory reads back the saved result. |

String methods use the regular expression semantics in spec 068. Custom Symbol.split and Symbol.replace hooks are outside this spec. JSON operates on the runtime's supported values and property model. Runtime-created NUL property keys, the reviver source-text context, DataView Float16 accessors, with BigInt accessors specified in spec 102, and resizable or detached buffers are outside this spec. Comparator call counts follow the runtime's stable sort algorithm.

Windows differential tests exercise outputs, exceptions, callbacks and mutation against the same inputs in Node.js. The differential fixture adapts selected cases from Test262 revision [44cb921](https://github.com/tc39/test262/tree/44cb9212bee64bec2775f53af2c988662818eb66/test/built-ins), including JSON reviver traversal and duplicate proto keys, replaceAll substitution tokens and the global flag check, toSorted hole handling, and DataView little-endian writes and bounds.
