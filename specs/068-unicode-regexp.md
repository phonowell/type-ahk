# 068 · Unicode regular expressions and match indices

Regular expression literals accept the `u`, `v`, and `d` flags. Unicode patterns match supplementary characters as code points and use UTF-16 offsets for `index`, `lastIndex`, and `indices`. The compiler expands Unicode properties and sets and preserves JavaScript whitespace and line terminators in Unicode patterns. Literal `source` and flags reflect the TypeScript pattern.

With `d`, every participating capture has a half-open index pair. Named captures share the same pair as their numbered entries. Missing captures and the `indices` property of a match without `d` supply undefined.

A Unicode pattern consisting of one surrogate escape matches that code unit only when it is unpaired. Global and sticky matches update `lastIndex` and reset it on failure. The runtime uses AutoHotkey PCRE for other patterns. PCRE backtracking, lookbehind and case folding retain the engine's compatibility limits, and explicit surrogate escapes in compound Unicode patterns report a source diagnostic.

| ID | Expected behavior |
| --- | --- |
| UR1 | A differential fixture compares supplementary characters, a start offset inside a surrogate pair, Unicode properties and sets, and public flag properties. |
| UR2 | The fixture compares numbered and named indices, empty and absent captures, and indices on a match without the flag. |
| UR3 | The bundled offline worker and CLI emit identical code for Unicode properties and set operators. |
| UR4 | The Windows fixture compares lone high and low surrogate matches, UTF-16 indices, and global and sticky state. |
