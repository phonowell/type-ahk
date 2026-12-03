# 086 · String conversion and operations

- `String(value)` uses ordinary string coercion. Calling it without an argument returns the empty string. A direct symbol argument returns its descriptive string. Implicit string conversion throws on symbols.
- `new String(value)` produces a distinct object. Its primitive value participates in ordinary coercion. Direct `instanceof String` checks identify these objects.
- String primitives and boxes expose `length`, numeric indexing, `toString` and `valueOf`. Computed numeric indices outside the string return `undefined`. Positions and lengths are measured in UTF-16 code units.
- Direct calls support `at`, `charAt`, `charCodeAt`, `codePointAt`, `slice`, `substring`, `indexOf`, `includes`, `startsWith`, `endsWith` and `trim`. Calls evaluate the receiver before the arguments. The character methods preserve their distinct out-of-range results.
- Number, boolean and bigint receivers support direct, argumentless `toString()`.
- `toUpperCase` and `toLowerCase` use Unicode 16.0.0 default casing, including expansions and Greek final sigma. They apply the same mapping regardless of the Windows locale.
- On string primitives, `hasOwnProperty` checks the UTF-16 indices and `length`. Numbers, booleans and bigints have no own properties.
- `Symbol.for` interns a string key in the script's symbol registry. `Symbol.keyFor` returns that key or `undefined` for a symbol created outside the registry.
- Source string literals containing a NUL or an unpaired surrogate still produce a diagnostic. Function source text and mutation of the built-in string prototype remain outside the supported runtime model.

| ID | Expected behavior |
| --- | --- |
| ST1 | The value-operators fixture compares boxed and primitive strings, object and array substitutions, explicit symbol conversion, and the implicit symbol conversion error with Node on Windows. |
| ST2 | The same fixture compares UTF-16 indexing and code points, clamped and relative positions, case-sensitive search, whitespace removal, optional calls and receiver evaluation order. |
