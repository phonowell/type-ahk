# 084 · Regular expression backreferences

A numbered or named backreference matches the text of its participating capture. If that capture has no value on the current match path, the backreference matches an empty string. The emitted pattern preserves capture numbering, name, match indices and public source text.

| ID | Expected behavior |
| --- | --- |
| RB1 | A differential fixture compares participating and skipped numbered and named groups, including a forward reference and a participating empty capture. |
| RB2 | The fixture verifies that a participating capture must match and that escaped text and character-class escapes keep their meaning. |
| RB3 | CLI and offline preview emit equivalent AHK for the same patterns. |

[ECMAScript BackreferenceMatcher](https://tc39.es/ecma262/multipage/text-processing.html#sec-backreference-matcher)

For non-Unicode patterns the frontend distinguishes legacy octal and identity escapes from capture references before translating to PCRE. Control escapes accept digits and underscore only within character classes. Invalid control escapes preserve the literal backslash.
