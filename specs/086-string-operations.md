# 086 · String conversion and operations

- `String(value)` uses ordinary string coercion. Calling it without an argument returns the empty string. A direct symbol argument returns its descriptive string. Implicit string conversion throws on symbols.
- `new String(value)` produces a distinct object. Its primitive value participates in ordinary coercion. Direct `instanceof String` checks identify these objects.
- String primitives and boxes expose `length`, numeric indexing, `toString` and `valueOf`. Computed numeric indices outside the string return `undefined`. Positions and lengths are measured in UTF-16 code units.
- Direct calls support `at`, `charAt`, `charCodeAt`, `codePointAt`, `slice`, `substring`, `indexOf`, `includes`, `startsWith`, `endsWith` and `trim`. Calls evaluate the receiver before the arguments. The character methods preserve their distinct out-of-range results.
- Number, boolean and bigint receivers support direct, argumentless `toString()`.
- `repeat` truncates fractional counts and rejects negative and infinite counts. `padStart` and `padEnd` repeat and truncate the fill in UTF-16 units and default to spaces.
- `toUpperCase` and `toLowerCase` use Unicode 16.0.0 default casing, including expansions and Greek final sigma. They apply the same mapping regardless of the Windows locale.
- On string primitives, `hasOwnProperty` checks the UTF-16 indices and `length`. Numbers, booleans and bigints have no own properties.
- `Symbol.for` interns a string key in the script's symbol registry. `Symbol.keyFor` returns that key or `undefined` for a symbol created outside the registry.
- Ambient additions to `SymbolConstructor` give literal property reads and writes on `Symbol` a shared slot. A declaration alone leaves its slot undefined. Calls through a symbol key use the runtime receiver, including when a class instance implements a structural record type.
- String and template literals can contain NUL and unpaired surrogate code units. The compiler reconstructs those units at runtime. Length, indexing, concatenation, equality, and string searches preserve the units. Literal record keys containing these units still produce a diagnostic. Native AutoHotkey operations may interpret NUL as a terminator.

| ID | Expected behavior |
| --- | --- |
| ST1 | The value-operators fixture compares boxed and primitive strings, object and array substitutions, explicit symbol conversion, and the implicit symbol conversion error with Node on Windows. |
| ST2 | The same fixture compares UTF-16 indexing and code points, clamped and relative positions, case-sensitive search, whitespace removal, optional calls and receiver evaluation order. |
| ST3 | The same fixture compares NUL and unpaired surrogates in string and template literals, including equality and substring searches across NUL. |
| ST4 | The same fixture initializes an augmented Symbol property and calls symbol-keyed methods on a record and a class instance. |
| ST5 | The same fixture compares repetition, padding, default fill, invalid counts and embedded NUL preservation with Node. |

Annex B substr takes a relative UTF-16 start and an optional count. Negative counts yield an empty string. The generic prototype method coerces its receiver before start and count.

Boxed string calls observe own method overrides. The includes, startsWith and endsWith methods consult Symbol.match before stringifying the search argument and propagate getter exceptions.
