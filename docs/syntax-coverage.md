# TypeScript syntax coverage

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

| Area | Implemented in this pass | Remaining work |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, using and additional iteration forms. [Specs 021, 022, 032, 033 and 038](../specs/README.md) | Per-iteration closures for block-scoped bindings, async cleanup, for-await and runtime access to arbitrary iterables. |
| Expressions | Conditional and comma expressions, update and logical assignments, optional access and guarded array or record receivers, computed keys, spread, destructuring, string conversions, regex and BigInt. [Specs 021, 023, 025, 028, 029 and 035–037](../specs/README.md) | Calls whose member itself is optional, complete coercion and equality rules, BigInt bitwise operations, and Unicode regex modes. |
| Functions and objects | Function expressions, default and rest parameters, object methods and accessors, class inheritance, private fields and module-level class expression initializers. [Specs 024, 026 and 034](../specs/README.md) | Class expressions evaluated repeatedly, decorators, dynamic class heritage, private member state checks and complete prototype semantics. |
| Suspension | Direct await in supported placements, conditional branches and `for`, `while` and `do…while` loops. Direct yield, delegation and synchronous generator iteration. [Specs 030, 031 and 039](../specs/README.md) | Suspension inside larger expressions or exception regions, yield inside loops, await inside other loop forms, async generators and top-level await. |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure and generic pass-through. [Spec 027](../specs/027-typescript-declarations.md) | Dynamic import, namespace objects as values, and cyclic module environments. |

The highest priority for further language work is a shared transformation for suspension and control flow. The async loop fixture covers nested loops and labeled jumps. Remaining acceptance cases include generator suspension in loops and exception unwinding across suspension.
