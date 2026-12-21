# 053 · Closures over loop bindings

- A function declaration immediately inside a loop body block is available throughout that block. Each iteration creates a distinct function value, including declarations with no captured JavaScript variables. An async loop preserves the current iteration's function across suspension.

- Closures capture a separate binding for each iteration of a block-scoped loop. Closures created in the same iteration share updates to that binding.
- A C-style let loop copies the head bindings before its first test and before each increment. Closures created by the initializer retain the initializer's bindings. A function-scoped var binding remains shared.
- The same rules apply across await or yield and to for-of, for-in, while and do-while bodies. Break and continue keep their existing targets.

| ID | Expected behavior |
| --- | --- |
| CL1 | A Windows fixture compares captured values, live writes, initializer and increment closures, and labeled jumps with Node.js. |
| CL2 | The same fixture compares closures retained across await and yield, array and record iteration, and top-level loop scope. |

[ECMAScript iteration environments](https://tc39.es/ecma262/2026/multipage/ecmascript-language-statements-and-declarations.html#sec-createperiterationenvironment)

A closure created in the right-hand expression of for-in or for-of captures uninitialized lexical loop bindings. Even after iteration, reading or writing them throws ReferenceError.

Closures writing a lexical binding inside a plain top-level script block update the original binding. Module initializer locals stay captured locally. Loop bodies retain separate iteration bindings.

A script block lowered inside a loop continuation keeps its declarations local to that continuation, including later writes to captured bindings.
