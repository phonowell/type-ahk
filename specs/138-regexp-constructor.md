# 138 · RegExp construction

| ID | Expected behavior |
| --- | --- |
| RC1 | `RegExp` is a first-class constructor with the standard `prototype`, `name`, `length`, and `Symbol.species` metadata. An ordinary call can return its existing RegExp argument. `new` creates a separate object with `lastIndex` reset. |
| RC2 | Direct calls and construction with string literals use the same translation as regular expression literals. Invalid flags and patterns throw a catchable `SyntaxError`. |
| RC3 | Runtime string patterns accept the common syntax and flags of the AutoHotkey regular-expression engine, with ECMAScript constructor coercion, normalized flags and escaped source text. Runtime Unicode property escapes and Unicode sets require a compile-time pattern. |
| RC4 | String `match` and `matchAll` invoke custom symbol methods with the original receiver, and construct a regular expression when the protocol method is absent. The built-in `Symbol.match` observes `exec` and the receiver's flags. Direct RegExp `Symbol.matchAll` invocation also supports a non-global matcher. |

Dynamic patterns remain subject to AutoHotkey engine differences in grammar and matching. Use literal patterns for Unicode set operations and property escapes.

[RegExp constructor](https://tc39.es/ecma262/2024/multipage/text-processing.html#sec-regexp-constructor)
