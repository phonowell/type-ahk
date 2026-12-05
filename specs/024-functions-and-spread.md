# 024 · Function parameters and spread

- Named and anonymous function expressions produce callable values. A named function expression can recurse through its private name.
- Default initializers run in declaration order if the argument is omitted or explicitly undefined. Any omitted parameter without an initializer receives undefined at runtime. Rest parameters receive a fresh array.
- Dense arrays and tuples can be spread into array literals and TypeScript calls. Each spread snapshots its elements before subsequent arguments or elements run. Built-in AHK calls use fixed positions for native argument conversion.

| ID | Expected behavior |
| --- | --- |
| P4 | A Node and Windows fixture compares recursive function expressions, default initialization order, explicit undefined, omitted parameters, and rest arguments. |
| P5 | The same fixture compares tuple and array spread, including mutation after a spread and multiple spread arguments. |

## Strict arguments object

An ordinary function with an `arguments` reference captures its supplied arguments before evaluating parameter defaults. The object exposes own index properties, a non-enumerable `length`, an iterator, and a strict `callee` accessor that throws `TypeError`. Named parameters and indexed properties can change independently. Arrow functions inside the function share its binding.
