# 135 · Runtime function length

| ID | Expected behavior |
| --- | --- |
| FL1 | The length of source functions, arrows, record methods and class methods counts parameters before the first initializer or rest parameter. An explicit TypeScript receiver parameter is erased, and a destructuring parameter counts as one. |
| FL2 | Constructors and extracted methods expose the same length through typed reads, dynamic reads and own property descriptors. The property is non-enumerable, non-writable and configurable. |
| FL3 | Bound functions subtract the number of bound arguments from the target length. Deleting a configurable length property removes the own value and allows lookup on the prototype. |

[ECMAScript 2024 ExpectedArgumentCount](https://tc39.es/ecma262/2024/multipage/ecmascript-language-functions-and-classes.html#sec-static-semantics-expectedargumentcount) · [SetFunctionLength](https://tc39.es/ecma262/2024/multipage/ordinary-and-exotic-objects-behaviours.html#sec-setfunctionlength)
