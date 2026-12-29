# 068 · Unicode regular expressions and match indices

Regular expression literals accept the `u`, `v`, and `d` flags. Unicode patterns match supplementary characters as code points and use UTF-16 offsets for `index`, `lastIndex`, and `indices`. The compiler expands Unicode properties and sets and preserves JavaScript whitespace and line terminators in Unicode patterns. Property names and values use Unicode 17.0.0 data, matching the pinned Test262 corpus and Node.js; code points assigned in later Unicode versions retain their earlier property membership. Literal `source` and flags reflect the TypeScript pattern.

With `d`, every participating capture has a half-open index pair. Named captures share the same pair as their numbered entries. Missing captures and the `indices` property of a match without `d` supply undefined.

Match metadata uses ordinary writable, enumerable and configurable array properties. `indices` exists only when the pattern has the `d` flag.

Unicode character sets, including their quantified forms and whole-string anchors, match UTF-16 surrogate pairs as one code point and match lone surrogates as individual code units. Global and sticky matches update `lastIndex` and reset it on failure. The runtime uses AutoHotkey PCRE for patterns outside the character set and directional matchers. PCRE backtracking, lookbehind and case folding retain the engine's compatibility limits, and explicit surrogate escapes that require the PCRE path report a source diagnostic.

Character sets without a Unicode flag consume individual UTF-16 code units, including both halves of a surrogate pair.

| ID | Expected behavior |
| --- | --- |
| UR1 | A differential fixture compares supplementary characters, a start offset inside a surrogate pair, Unicode properties and sets, and public flag properties. |
| UR2 | The fixture compares numbered and named indices, empty and absent captures, and indices on a match without the flag. |
| UR3 | The bundled offline worker and CLI emit identical code for Unicode properties and set operators. |
| UR4 | The Windows fixture compares lone high and low surrogate matches, UTF-16 indices, and global and sticky state. |
| UR5 | The Windows fixture builds a large UTF-16 subject through indexed array writes and `String.fromCodePoint.apply`, then matches a Unicode property complement. It also checks bounded and lazy quantifiers, anchor selection, and match indices across supplementary code points. |
| UR6 | Annex B `RegExp.prototype.compile` updates any receiver with regular expression internal slots, copies patterns from internal state, and resets `lastIndex`. When `lastIndex` is non-writable it throws after updating the pattern. |
| UR7 | Construction through a RegExp subclass uses the ordinary RegExp pattern and flag conversion rules. |
| UR8 | Non-Unicode patterns match adjacent high and low surrogate literals or positive classes as supplementary characters. Capture offsets and lastIndex count UTF-16 units. |
| UR9 | The differential fixture checks Unicode 17 property membership for code points whose properties changed in later Unicode versions. |

[ECMAScript 2024 RegExp.prototype.compile](https://tc39.es/ecma262/2024/multipage/additional-ecmascript-features-for-web-browsers.html#sec-regexp.prototype.compile)

Single-character multiline patterns recognize all four line terminators, paired code points and isolated surrogate units. A leading start-anchor alternative can return an empty match before the character-set branch, including when advancing past a surrogate pair.

Long single-set searches and anchored repetitions preserve UTF-16 indices across embedded NUL and supplementary characters. Only nonzero, non-surrogate BMP search sets use native wide string scans.

Static regular expressions with backwards assertions, quantified captures or Unicode backreferences can use a directional matcher for supported atoms. Within lookbehind, consume atoms right to left while preserving source-order capture numbers and alternative priority. Assertions commit their first success. Restore captures on backtracking, clear nested captures on repetition and reject empty optional iterations. Preserve UTF-16 offsets, named groups and lastIndex.

Case-insensitive BMP singleton patterns use ECMAScript folding for the selected Unicode mode. Simple literal repetitions exceeding the host string limit fail to match without overflowing the host quantifier parser.
Anchored nonempty repetitions of Unicode string properties can use iterative reachability over all matching sequence lengths and individual code points.

Directional assertions and numeric backreferences use Unicode simple case folding
in iu mode. Apply case closure before complementing classes. Legacy i canonicalizes
one UTF-16 unit without multi-unit expansions or non-ASCII mappings to ASCII.

UR10 pins both tables to Unicode 17.0.0. Regenerate the offline compiler data
with `node tools/generate-regexp-folds.js` after updating the Unicode version.

In non-Unicode patterns, adjacent mandatory high and low surrogate classes have the same meaning for raw UTF-16 units and Unicode escapes. Never fuse across a capture or a quantified half.
