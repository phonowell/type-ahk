# 036 · Regular expression literals

- A regular expression literal creates a new matcher. Supported flags include global, ignore case, multiline, dot-all and sticky. The global and sticky forms update the UTF-16 position in `lastIndex` and reset it after a failed match.
- `test` returns a boolean. `exec` returns captures, input, the match index and any named groups. A capture that did not participate yields undefined.
- AutoHotkey supplies the PCRE engine. The supported patterns use the common JavaScript and PCRE syntax. Unicode mode, Unicode sets and match indices have separate runtime requirements.

| ID | Expected behavior |
| --- | --- |
| RE1 | A Node and Windows fixture compares regex literals, captures, groups, flags and match positions. |
| RE2 | The same fixture compares global and sticky state across success, failure and manual position changes. |
