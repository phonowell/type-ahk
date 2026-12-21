# 132 · Object and String prototype methods

| ID | Expected behavior |
| --- | --- |
| PS1 | Standard Object prototype methods have stable identities, names, lengths and property attributes. They can be borrowed by other receivers. |
| PS2 | Object.prototype.toString reports the built-in tag or a string-valued Symbol.toStringTag. Object.prototype.valueOf boxes primitives, and isPrototypeOf follows the prototype chain. |
| PS3 | Exposed String prototype methods share identities across aliases, primitive and boxed property reads, and reflection. Borrowed methods coerce compatible receivers. String.prototype.toString and valueOf enforce the String brand. |
| PS4 | String trimming aliases share their functions. The String iterator accepts compatible receivers. Annex B HTML string methods escape quotes in attribute values. |
| PS5 | The Annex B accessor methods define enumerable, configurable accessors. Lookup follows the prototype chain and stops at the first own descriptor for the key. |

[ECMAScript 2024 Object prototype](https://tc39.es/ecma262/2024/multipage/fundamental-objects.html#sec-properties-of-the-object-prototype-object) · [String prototype](https://tc39.es/ecma262/2024/multipage/text-processing.html#sec-properties-of-the-string-prototype-object)

Boolean, Number and String prototypes have their own primitive brands. String.prototype holds the empty string. An object inheriting from a primitive prototype does not inherit its internal slot.

String subclasses expose an own length descriptor and inherit string methods when no class method overrides them.
