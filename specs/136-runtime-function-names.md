# 136 · Runtime function names

| ID | Expected behavior |
| --- | --- |
| FN1 | Declared names are preserved for functions and classes. Anonymous function and class expressions infer names from variable, parameter and destructuring defaults, identifier assignments, default exports and named properties. An expression used without a naming context has an empty name. |
| FN2 | Object and class methods use their property keys as names, with `get` and `set` prefixes for accessors. A computed key is evaluated once. Symbol names use the symbol description in brackets. |
| FN3 | The initial `name` property is an own property and is non-writable, non-enumerable and configurable. Bound functions use the target's observable name. Deleting the property removes the implicit own name. A class member declared as `static name` takes precedence over the inferred name. |

[ECMAScript 2024 NamedEvaluation](https://tc39.es/ecma262/2024/multipage/ecmascript-language-functions-and-classes.html#sec-runtime-semantics-namedevaluation) · [SetFunctionName](https://tc39.es/ecma262/2024/multipage/ordinary-and-exotic-objects-behaviours.html#sec-setfunctionname)
