# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, resource declarations, per-iteration closures, and synchronous and asynchronous iterator protocols with record or class results. [Specs 021, 022, 032, 033, 038, 047, 048, 053, 054, 057 and 060](../specs/README.md) | |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and member calls, computed keys, iterable spread and destructuring with suspension, abstract equality and relational comparison, Unicode regex, match indices and backreferences to unset captures, and Number and BigInt arithmetic, bitwise operations and arithmetic coercion. [Specs 021, 023, 025, 028, 029, 035–037, 055, 056, 058, 059, 068–073 and 084](../specs/README.md) | PCRE backtracking, lookbehind and case folding differences documented in [Spec 068](../specs/068-unicode-regexp.md). |
| Functions and objects | Function expressions, parameters, object methods and accessors, record prototype chains and property descriptors, private element checks, prototype reflection for classes and built-in values, prototype mutation between compatible class objects, and standard decorators with symbol keys and inherited metadata. [Specs 024, 026, 034, 063–067, 076–080 and 083](../specs/README.md) | Class prototype links to records or null. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal, top-level await in cyclic module graphs and user-defined thenable resolution. [Specs 030, 031, 039–049, 052, 054, 057 and 061](../specs/README.md) | |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal, finite and project-based dynamic imports with path aliases, cyclic evaluation, and JSON default and namespace imports and re-exports with import attributes. [Specs 027, 049–052, 062, 074, 075, 081 and 082](../specs/README.md) | |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.
