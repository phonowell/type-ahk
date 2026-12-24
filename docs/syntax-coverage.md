# TypeScript syntax coverage

English · [中文](syntax-coverage.zh.md)

[Browse specs by topic](../specs/README.md) · [Check Windows runtime results and limitations](runtime-coverage.md)

The CLI and offline playground use the same TypeScript frontend and AHK emitter. Numbered specs define the supported forms and runtime behavior. The Windows suite runs generated scripts and compares their output to the same scenario executed as JavaScript.

For errors across files, check [project configuration](../specs/009-project-configuration.md), [source package resolution](../specs/090-source-packages.md) and [JavaScript package boundaries](../specs/093-embedded-javascript-packages.md).

| Area | Supported behavior | Known limits |
| --- | --- | --- |
| Statements | C-style loops, do-while, switch fallthrough, labels, exceptions, var bindings, resource declarations, per-iteration closures, and synchronous and asynchronous iterator protocols with record or class results. [Specs 021, 022, 032, 033, 038, 047, 048, 053, 054, 057 and 060](../specs/README.md) | |
| Expressions | Conditional and comma expressions, prefix and postfix updates on variables, writable properties and array elements, compound and logical assignments, optional access and member calls, computed keys, iterable spread and destructuring with suspension, abstract equality and relational comparison, Unicode regex, match indices and backreferences to unset captures, and Number and BigInt arithmetic, bitwise operations and arithmetic coercion. [Specs 021, 023, 025, 028, 029, 035–037, 055, 056, 058, 059, 068–073 and 084](../specs/README.md) | PCRE backtracking, lookbehind and case folding differences documented in [Spec 068](../specs/068-unicode-regexp.md). |
| Strings | String conversion, boxed strings, object and array interpolation, UTF-16 indexing, character access, slicing and search. NUL and unpaired surrogate code units in string and template literals. [Spec 086](../specs/086-string-operations.md) | Literal record keys containing unpaired surrogates. |
| Collections and buffers | Insertion-ordered `Map` and `Set`, with live iterators and SameValueZero keys. Fixed-length, zero-initialized `SharedArrayBuffer` with copying `slice`. [Spec 085](../specs/085-keyed-collections.md) · [Spec 087](../specs/087-shared-array-buffer.md) | Buffer views, Atomics, cross-worker sharing and custom buffer species. |
| Date | Timestamp and ISO date construction, local calendar conversion, UTC normalization and getters, and ISO and JSON serialization. [Spec 088](../specs/088-date.md) | Date parsing follows the ISO grammar in the spec. |
| Internationalization | Locale identifiers, locale lookup, text segmentation, list parts, localized number and date formatting, date intervals, locale-aware casing and collation, plural rules, relative time and Intl value enumeration on Windows ICU. [Spec 089](../specs/089-internationalization.md) | Date and time style presets and exact field sources for compressed date intervals on older ICU versions. |
| Functions and objects | Function expressions, parameters, object methods and accessors, computed property-key conversion, property descriptors, private element checks, inheritance from built-in classes, prototype chains and mutation for records, arrays and class instances, and standard decorators with symbol keys and inherited metadata. [Specs 024, 026, 034, 063–067, 076–080 and 083](../specs/README.md) | Some typed member accesses still use the native AutoHotkey prototype chain. |
| Suspension | Await and yield in supported expressions, conditionals, loops, switches, labeled blocks and exception regions. Synchronous and asynchronous generators, iterator closure, async disposal, top-level await in cyclic module graphs and user-defined thenable resolution. [Specs 030, 031, 039–049, 052, 054, 057 and 061](../specs/README.md) | |
| Declarations and modules | Enums, merged internal namespaces, expression default exports, overload erasure, generic pass-through, live module namespace values, literal, finite and project-based dynamic imports with path aliases, cyclic evaluation, JSON imports and re-exports with import attributes, and installed TypeScript source packages. [Specs 027, 049–052, 062, 074, 075, 081, 082 and 090](../specs/README.md) | Runtime imports require a supported implementation. See [Spec 090](../specs/090-source-packages.md) for package entry conditions. |

The suspension fixtures cover nested loops, labeled jumps, pending completions through finally and early iterator closure.

## TypeScript conformance baseline

The baseline uses the [TypeScript 6.0.3 conformance corpus](https://github.com/microsoft/TypeScript/tree/050880ce59e30b356b686bd3144efe24f875ebc8/tests/cases/conformance) and the compiler's strict ES module profile. It compiles each eligible `.ts` file in isolation. Files outside that entry format, files with explicit non-strict settings, and harness-defined projects with virtual files or links have separate counts. TypeScript diagnostics under the current profile also have a separate count. The denominator contains successful compilations, `type-ahk` diagnostics and compiler exceptions. The report includes per-file results and totals by upstream directory. Windows differential fixtures measure runtime behavior separately.

The initial baseline passed **721 of 1,208 eligible files (59.7%)**. Of the 5,908 corpus files, 1,161 explicitly relaxed a strictness option, 1,007 used virtual files or links, 249 used other file formats, and 2,283 produced TypeScript diagnostics under the initial profile.

The current compiler passes **1,212 of 1,212 eligible cases (100%)** on the same corpus. Under the current profile, 2,279 files produce TypeScript diagnostics. The two decorator directories contribute 61 passing cases.

| Upstream directory | Initial | Current |
| --- | ---: | ---: |
| Classes | 76 / 106 | 106 / 106 |
| Expressions | 18 / 64 | 64 / 64 |
| Statements | 23 / 28 | 28 / 28 |
| External modules | 28 / 34 | 34 / 34 |
| Async | 18 / 68 | 68 / 68 |
| Generators | 6 / 8 | 8 / 8 |
| Type system | 69 / 167 | 167 / 167 |
| Decorators | | 61 / 61 |

```sh
git clone --depth 1 --branch v6.0.3 https://github.com/microsoft/TypeScript.git /tmp/typescript-v6.0.3
pnpm run build
node test/syntax-conformance.js /tmp/typescript-v6.0.3/tests/cases/conformance > /tmp/type-ahk-conformance-results.json
```
