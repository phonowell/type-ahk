# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, using and for-await iteration, per-iteration closures and resource declarations in loop headers. [Specs 021, 022, 032, 033, 038, 047, 048, 053 and 054](../specs/README.md) | User-defined iterator protocols. |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and guarded array or record receivers, computed keys, spread, destructuring, string conversions, regex and BigInt. [Specs 021, 023, 025, 028, 029 and 035–037](../specs/README.md) | Calls whose member itself is optional, complete coercion and equality rules, BigInt bitwise operations, and Unicode regex modes. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, class inheritance, private fields and module-level class expression initializers. [Specs 024, 026 and 034](../specs/README.md) | Class expressions evaluated repeatedly, decorators, dynamic class heritage, private member state checks and complete prototype semantics. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal and top-level await in cyclic module graphs. [Specs 030, 031, 039–049, 052 and 054](../specs/README.md) | Resources declared directly in switch clauses. |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal dynamic imports and cyclic evaluation. [Specs 027 and 049–052](../specs/README.md) | Computed dynamic import specifiers and module import attributes. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
