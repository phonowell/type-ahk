# 080 · Built-in value prototype reflection

`Object.getPrototypeOf` returns the corresponding built-in prototype for supported primitive values, arrays, functions, regular expressions and promises. These prototypes have stable identity and share `Object.prototype` as their prototype. A root class constructor uses `Function.prototype`. The prototype of `Object.prototype` is null. Null and undefined cause a type error when queried.

`Object.hasOwn` recognizes existing array elements, string indices and the length property of arrays and strings. Holes and out-of-range indices are absent. A string index corresponds to one UTF-16 code unit. Property keys are converted using the existing string and symbol rules.

TypeScript's standard declaration of `Object.hasOwn` takes an object, so its primitive string calls require an explicit type-check override. Built-in prototype objects support reflection on their identity and chain. Installing or invoking built-in methods through those prototype objects is outside this milestone.

| ID | Expected behavior |
| --- | --- |
| BP1 | A Windows differential fixture compares prototype identities for the supported built-in values, including two different instances of each reference type. |
| BP2 | The fixture compares own-property queries for sparse arrays and strings with supplementary characters, and checks the rejection of null and undefined. |
| BP3 | CLI and offline preview emit equivalent AHK. |

[ECMAScript prototype and own-property queries](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.getprototypeof)
