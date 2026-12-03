# 036 · Regular expression literals

- A regular expression literal creates a new matcher. Supported flags include global, ignore case, multiline, dot-all and sticky. The global and sticky forms update the UTF-16 position in `lastIndex` and reset it after a failed match.
- `String.prototype.match` accepts a compiled regular expression. Without the global flag, it returns the same result as `exec`. Global matching starts from zero and returns the full match strings or null. Empty matches advance one code unit, or one code point with a Unicode flag.
- `test` returns a boolean. `exec` returns captures, input, the match index and any named groups. A capture that did not participate yields undefined.
- AutoHotkey supplies the PCRE engine. See [068 Unicode regular expressions and match indices](068-unicode-regexp.md) for Unicode and index flags.

| ID | Expected behavior |
| --- | --- |
| RE1 | A Node and Windows fixture compares regex literals, captures, groups, flags and match positions. |
| RE2 | The same fixture compares global and sticky state across success, failure and manual position changes. |
| RE3 | The same fixture compares string matches with captures, no match, global matching and an empty Unicode pattern. |
