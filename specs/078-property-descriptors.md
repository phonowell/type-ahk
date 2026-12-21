# 078 · Record property descriptors

`Object.defineProperty` and `Object.getOwnPropertyDescriptor` define and inspect descriptors for ordinary records. Descriptors can hold a data value or an accessor pair. Each operation uses the supplied property key, including symbols. Omitting an attribute preserves it for an existing property. For a new property, the omitted flags default to false.

Nonwritable properties reject assignment. Nonconfigurable properties reject effective changes to their kind or locked attributes and reject deletion. Accessors receive the original receiver. Descriptor queries report only own properties.

`Object.create` can apply a map of descriptors to the new record. Own enumerable properties are copied by spread and rest. `for…in` treats nonenumerable own and inherited names as shadowing deeper names and emits only enumerable strings.

| ID | Expected behavior |
| --- | --- |
| PD1 | A differential fixture compares creation, descriptor queries, and rejection of invalid writes, redefinitions and deletes. |
| PD2 | The fixture compares accessor receivers, symbols, own copies and enumeration with nonenumerable shadowing. |
| PD3 | CLI and offline preview emit equivalent AHK for the same descriptor operations. |

[ECMAScript property descriptors](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.defineproperty)

Boxed strings enumerate all index keys before length. Redefining a function name or length preserves its original order. An indexed write on Array.prototype extends its length.

Repeated writes to an existing own writable data property retain insertion order and attributes even on non-extensible objects. Keep read-only rejection, accessor dispatch, inherited setters and alternate Reflect receivers observable.
