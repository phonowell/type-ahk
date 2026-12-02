# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, resource declarations, per-iteration closures, and synchronous and asynchronous iterator protocols with record or class results. [Specs 021, 022, 032, 033, 038, 047, 048, 053, 054, 057 and 060](../specs/README.md) | |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and member calls, computed keys, iterable spread and destructuring with suspension, abstract equality and relational comparison, Unicode regex and match indices, and Number and BigInt arithmetic, bitwise operations and arithmetic coercion. [Specs 021, 023, 025, 028, 029, 035–037, 055, 056, 058, 059 and 068–073](../specs/README.md) | PCRE compatibility gaps. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, private element checks, and runtime classes with computed keys, suspended heritage and key expressions, writes through super, and standard decorators for classes and elements. [Specs 024, 026, 034, 063–067 and 076](../specs/README.md) | Symbol-named decorated elements, decorator metadata and complete prototype semantics. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal, top-level await in cyclic module graphs and user-defined thenable resolution. [Specs 030, 031, 039–049, 052, 054, 057 and 061](../specs/README.md) | |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal, finite and project-based dynamic imports, cyclic evaluation, and JSON default imports and re-exports with import attributes. [Specs 027, 049–052, 062, 074 and 075](../specs/README.md) | Wildcard aliases with fixed targets in project-based imports and static JSON namespace imports. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
