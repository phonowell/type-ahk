# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, using and for-await iteration. [Specs 021, 022, 032, 033, 038, 047 and 048](../specs/README.md) | Per-iteration closures for block-scoped bindings, resource declarations in loop headers and arbitrary iterators. |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and guarded array or record receivers, computed keys, spread, destructuring, string conversions, regex and BigInt. [Specs 021, 023, 025, 028, 029 and 035–037](../specs/README.md) | Calls whose member itself is optional, complete coercion and equality rules, BigInt bitwise operations, and Unicode regex modes. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, class inheritance, private fields and module-level class expression initializers. [Specs 024, 026 and 034](../specs/README.md) | Class expressions evaluated repeatedly, decorators, dynamic class heritage, private member state checks and complete prototype semantics. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal and top-level await. [Specs 030, 031 and 039–049](../specs/README.md) | Top-level await in cyclic module graphs. |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through and live module namespace values. [Specs 027 and 049–050](../specs/README.md) | Dynamic import and cyclic module environments. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
