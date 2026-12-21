# 138 · RegExp construction

| ID | Expected behavior |
| --- | --- |
| RC1 | `RegExp` is a first-class constructor with the standard `prototype`, `name`, `length`, and `Symbol.species` metadata. An ordinary call can return its existing RegExp argument. `new` creates a separate object with `lastIndex` reset. |
| RC2 | Direct calls and construction with string literals use the same translation as regular expression literals. Invalid flags and patterns throw a catchable `SyntaxError`. |
| RC3 | Runtime string patterns accept the common syntax and flags of the AutoHotkey regular-expression engine, with ECMAScript constructor coercion, normalized flags and escaped source text. Runtime Unicode property escapes and Unicode sets require a compile-time pattern. |
| RC4 | String `match` and `matchAll` invoke custom symbol methods with the original receiver, and construct a regular expression when the protocol method is absent. The built-in `Symbol.match` observes `exec` and the receiver's flags. Direct RegExp `Symbol.matchAll` invocation also supports a non-global matcher. |
| RC5 | String `search`, `replace`, `replaceAll` and `split` dispatch their symbol methods before converting the string receiver. A present non-callable method throws. `replaceAll` validates the global flag before looking up the method for a RegExp. The string fallback of `split` converts the limit and then the separator, including when the limit is zero. |
| RC6 | The RegExp symbol methods accept object receivers, use the receiver's observable `exec`, and preserve the ordering of input coercion, state changes and result reads. Search restores `lastIndex` after a completed match attempt. Replace supports capture substitutions and callback arguments from custom match objects. |
| RC7 | RegExp split and matchAll create a matcher via `Symbol.species`. Split adds the sticky flag and includes captures. MatchAll copies the starting index and advances zero-width matches in Unicode mode. |
| RC8 | Compiled named groups retain their original ECMAScript identifier names, including escaped and non-ASCII names. Capture and index group objects have null prototypes and ordinary mutable data properties. Copying a pattern preserves capture names. |
| RC9 | Runtime pattern construction translates JavaScript empty classes, whitespace, and multiline anchors to the corresponding AutoHotkey pattern. Unicode construction rejects malformed hexadecimal and identity escapes, delimiters, and incomplete quantifiers. |
| RC10 | For ASCII patterns without Unicode flags or escapes, wildcards such as `[^]` and `.` consume one UTF-16 code unit. Captures and indices refer to the original input. With `u`, they consume a full code point. |

Dynamic patterns remain subject to AutoHotkey engine differences in grammar and matching. Use literal patterns for Unicode set operations and property escapes.

[RegExp constructor](https://tc39.es/ecma262/2024/multipage/text-processing.html#sec-regexp-constructor)

Runtime Unicode character classes reject escaped B, k and NUL. Raw NUL code units are encoded for the host pattern engine without truncating the pattern.

RegExp subclasses inherit the Symbol.species getter with the subclass as receiver.
Unicode singleton astral patterns compiled at runtime skip unpaired surrogates.
