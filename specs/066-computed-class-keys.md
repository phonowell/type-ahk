# 066 · Computed class keys

Computed field, method and accessor names accept string and number expressions. The heritage expression runs first. Each key is evaluated once, in declaration order, before static fields and blocks run. Instance field initializers reuse the keys captured at class creation.

Bracket reads, calls and writes on class instances and constructors use the same names as dot access. Names remain case-sensitive. Computed accessors sharing a name form a getter and setter pair. Computed `super` access uses the defining class's base and preserves the current receiver.

See [067 Suspension during class definition](067-suspended-class-definitions.md) for `await` and `yield` in computed keys.

| ID | Expected behavior |
| --- | --- |
| CK1 | A differential fixture compares key evaluation order, method invocation, case-sensitive names, and field initialization over several instances. |
| CK2 | The fixture compares computed accessor pairing, static and instance bracket access, and a computed `super` update with a single key evaluation. |

[ECMAScript class definition evaluation](https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-classdefinitionevaluation)
Computed method and accessor names preserve their source spelling when the same key is used in a statically named member elsewhere. For example, a getter with a computed key `read` has the function name `get read`.

Computed static methods, accessors and fields cannot redefine the nonconfigurable prototype. Private names in computed keys resolve against the class under construction. Reading a setter-only private property throws TypeError. JavaScript static methods named constructor remain distinct from the instance constructor.

Duplicate methods replace earlier methods of the same name. Numeric static keys precede length, name and prototype, and redefining an existing static key retains its position.
