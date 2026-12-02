# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, resource declarations, per-iteration closures, and iteration over compiled synchronous and asynchronous iterator protocols. [Specs 021, 022, 032, 033, 038, 047, 048, 053, 054 and 057](../specs/README.md) | Iterator result objects represented by classes. |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and member calls, computed keys, iterable spread and destructuring, string conversions, regex and BigInt arithmetic and bitwise operations. [Specs 021, 023, 025, 028, 029, 035–037, 055, 056, 058 and 059](../specs/README.md) | Suspension within iterable patterns, complete coercion and equality rules, and Unicode regex modes. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, class inheritance, private fields and module-level class expression initializers. [Specs 024, 026 and 034](../specs/README.md) | Class expressions evaluated repeatedly, decorators, dynamic class heritage, private member state checks and complete prototype semantics. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal and top-level await in cyclic module graphs. [Specs 030, 031, 039–049, 052, 054 and 057](../specs/README.md) | Thenable assimilation for user-defined records and classes. |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal dynamic imports and cyclic evaluation. [Specs 027 and 049–052](../specs/README.md) | Computed dynamic import specifiers and module import attributes. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
