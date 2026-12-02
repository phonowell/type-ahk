# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, resource declarations, per-iteration closures, and synchronous and asynchronous iterator protocols with record or class results. [Specs 021, 022, 032, 033, 038, 047, 048, 053, 054, 057 and 060](../specs/README.md) | |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and member calls, computed keys, iterable spread and destructuring, string conversions, regex and BigInt arithmetic and bitwise operations. [Specs 021, 023, 025, 028, 029, 035–037, 055, 056, 058 and 059](../specs/README.md) | Suspension within iterable patterns, complete coercion and equality rules, and Unicode regex modes. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, class inheritance, private fields, and runtime class evaluation with computed heritage expressions. [Specs 024, 026, 034 and 063](../specs/README.md) | Decorators, computed heritage in module-level class declarations, private member state checks and complete prototype semantics. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal, top-level await in cyclic module graphs and user-defined thenable resolution. [Specs 030, 031, 039–049, 052, 054, 057 and 061](../specs/README.md) | |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal and finite computed dynamic imports and cyclic evaluation. [Specs 027, 049–052 and 062](../specs/README.md) | Open-ended dynamic import specifiers and module import attributes. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
