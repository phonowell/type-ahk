# Specifications

English · [中文](README.zh.md)

[Syntax coverage](../docs/syntax-coverage.md) · [Runtime coverage](../docs/runtime-coverage.md) · [Benchmarks](../docs/benchmarks.md)

## Compiler, CLI and preview

| Milestone | Specification |
| --- | --- |
| 001 | [Native compiler foundation](001-native-compiler.md) |
| 002 | [Handwritten AutoHotkey libraries](002-native-libraries.md) |
| 003 | [Live compilation preview](003-live-preview.md) |
| 004 | [Windows workspace launcher](004-workspace-launcher.md) |
| 005 | [Windows executable packaging](005-executable-packaging.md) |
| 008 | [Runtime source locations](008-runtime-source-locations.md) |
| 009 | [Project configuration](009-project-configuration.md) |
| 010 | [Project preview](010-project-preview.md) |
| 012 | [Offline HTML preview](012-offline-preview.md) |
| 013 | [Browser project files](013-preview-project-files.md) |
| 014 | [Native automation API](014-native-automation-api.md) |
| 016 | [Workspace layouts](016-workspace-layouts.md) |
| 017 | [Readable collection output](017-readable-output.md) |
| 019 | [Project aliases in the playground](019-preview-project-configuration.md) |
| 020 | [TypeScript editing in the playground](020-typescript-editor.md) |
| 090 | [Installable source packages](090-source-packages.md) |
| 093 | [Embedded JavaScript packages](093-embedded-javascript-packages.md) |
| 095 | [WebView2 windows](095-webview.md) |
| 125 | [Test262 early errors](125-test262-early-errors.md) |
| 131 | [Unresolved runtime identifiers](131-unresolved-runtime-identifiers.md) |

## Modules

| Milestone | Specification |
| --- | --- |
| 015 | [Module composition](015-module-composition.md) |
| 049 | [Top-level await and module initialization](049-top-level-await.md) |
| 050 | [Module namespace values](050-module-namespace-values.md) |
| 051 | [Dynamic module import](051-dynamic-import.md) |
| 052 | [Cyclic module evaluation](052-cyclic-modules.md) |
| 062 | [Computed dynamic imports](062-computed-import.md) |
| 074 | [JSON module import attributes](074-json-import-attributes.md) |
| 075 | [Project-based dynamic imports](075-project-dynamic-imports.md) |
| 081 | [Fixed targets in wildcard path aliases](081-fixed-path-aliases.md) |
| 082 | [Static JSON namespace imports](082-json-namespace-imports.md) |

## Functions, control flow and iteration

| Milestone | Specification |
| --- | --- |
| 011 | [Loops and string templates](011-loops-and-templates.md) |
| 018 | [Arrow function values](018-function-expressions.md) |
| 021 | [Control flow and update operators](021-control-flow-and-operators.md) |
| 022 | [Branching and exceptions](022-branching-and-exceptions.md) |
| 023 | [Nullish values and optional access](023-nullish-values.md) |
| 024 | [Function parameters and spread](024-functions-and-spread.md) |
| 025 | [Destructuring](025-destructuring.md) |
| 027 | [TypeScript runtime declarations](027-typescript-declarations.md) |
| 032 | [Tagged templates and var bindings](032-tagged-templates-and-var.md) |
| 033 | [Explicit resource management](033-explicit-disposal.md) |
| 038 | [String and array iteration forms](038-iteration.md) |
| 053 | [Closures over loop bindings](053-loop-closures.md) |
| 054 | [Resource declarations in loop headers](054-loop-resources.md) |
| 055 | [Optional member calls](055-optional-member-calls.md) |
| 057 | [User-defined iterator protocols](057-iterator-protocols.md) |
| 058 | [Iterable spread](058-iterable-spread.md) |
| 059 | [Iterable destructuring](059-iterable-destructuring.md) |
| 060 | [Iterator result objects](060-iterator-result-objects.md) |
| 076 | [Standard class decorators](076-standard-decorators.md) |
| 117 | [Function prototype invocation](117-function-prototype-invocation.md) |
| 135 | [Runtime function length](135-runtime-function-length.md) |
| 136 | [Runtime function names](136-runtime-function-names.md) |
| 142 | [Function constructor](142-function-constructor.md) |
| 143 | [Literal eval](143-literal-eval.md) |

## Async functions and generators

| Milestone | Specification |
| --- | --- |
| 030 | [Async functions and await](030-async-functions.md) |
| 031 | [Synchronous generators](031-generators.md) |
| 039 | [Await in synchronous loop forms](039-async-loops.md) |
| 040 | [Generator suspension in synchronous loop forms](040-generator-loops.md) |
| 041 | [Suspension in collection loops](041-suspended-enumeration.md) |
| 042 | [Exception handling across await](042-async-exception-regions.md) |
| 043 | [Generator completion across yield](043-generator-exception-regions.md) |
| 044 | [Suspension while consuming a generator](044-suspended-generator-iteration.md) |
| 045 | [Await and yield within expressions](045-suspended-expressions.md) |
| 046 | [Suspension in switch and labeled statements](046-suspended-branches.md) |
| 047 | [Async generators and async iteration](047-async-generators.md) |
| 048 | [Resource disposal across suspension](048-async-disposal.md) |
| 061 | [Thenable resolution](061-thenable-resolution.md) |
| 067 | [Suspension during class definition](067-suspended-class-definitions.md) |
| 073 | [Suspension in destructuring](073-suspended-destructuring.md) |
| 126 | [Date and Promise intrinsics](126-date-promise-intrinsics.md) |

## Objects, classes and reflection

| Milestone | Specification |
| --- | --- |
| 007 | [Records](007-records.md) |
| 026 | [Classes and inheritance](026-classes.md) |
| 029 | [Computed record keys and iteration](029-record-operations.md) |
| 034 | [Object methods and accessors](034-object-methods-and-accessors.md) |
| 063 | [Runtime classes](063-runtime-classes.md) |
| 064 | [Private member checks](064-private-members.md) |
| 065 | [Writes through super](065-super-writes.md) |
| 066 | [Computed class keys](066-computed-class-keys.md) |
| 077 | [Object prototypes](077-object-prototypes.md) |
| 078 | [Record property descriptors](078-property-descriptors.md) |
| 079 | [Class prototype reflection](079-class-prototypes.md) |
| 080 | [Built-in value prototype reflection](080-built-in-prototypes.md) |
| 083 | [Prototype mutation on class objects](083-class-prototype-mutation.md) |
| 100 | [Object entries and Promise combinators](100-object-entries-and-promise-combinators.md) |
| 104 | [Ordinary record integrity and reflection](104-record-integrity-and-reflection.md) |
| 114 | [Error constructor identity](114-error-intrinsics.md) |
| 115 | [Object constructor and static method identity](115-object-intrinsics.md) |
| 118 | [Own property observation](118-own-property-observation.md) |
| 119 | [Construction and new.target](119-construction.md) |
| 121 | [Symbol function and prototype](121-symbol-intrinsics.md) |
| 123 | [Property enumeration](123-property-enumeration.md) |
| 124 | [Class methods as values](124-class-method-values.md) |
| 132 | [Object and String prototype methods](132-object-and-string-prototype-methods.md) |
| 140 | [Proxy operations](140-proxy-operations.md) |
| 141 | [Global object](141-global-object.md) |

## Arrays, collections and binary data

| Milestone | Specification |
| --- | --- |
| 006 | [Dense arrays](006-arrays.md) |
| 035 | [Sparse array syntax](035-sparse-arrays.md) |
| 085 | [Map and Set](085-keyed-collections.md) |
| 087 | [Fixed-length SharedArrayBuffer](087-shared-array-buffer.md) |
| 091 | [Array search, reduction and flattening](091-array-search-and-reduction.md) |
| 092 | [ArrayBuffer and Uint8Array](092-byte-arrays.md) |
| 097 | [Runtime data operations](097-runtime-data-operations.md) |
| 099 | [Collection and text operations](099-collection-and-text-operations.md) |
| 102 | [Typed array element formats](102-typed-array-elements.md) |
| 109 | [Resizable buffers and view bounds](109-resizable-buffers.md) |
| 110 | [Waiting on shared integer views](110-atomic-waits.md) |
| 111 | [Atomic integer operations](111-atomic-integer-operations.md) |
| 113 | [Array constructor identity](113-array-intrinsics.md) |
| 116 | [Typed array constructor and prototype identity](116-typed-array-intrinsics.md) |
| 122 | [Binary storage constructors](122-binary-storage-intrinsics.md) |
| 127 | [Buffer feature detection](127-buffer-feature-detection.md) |
| 128 | [Array properties and generic methods](128-array-property-and-generic-methods.md) |
| 129 | [TypedArray prototype methods](129-typed-array-prototype-methods.md) |
| 130 | [Array and typed array property descriptors](130-array-and-typed-array-descriptors.md) |
| 133 | [Map and Set intrinsics](133-map-set-intrinsics.md) |
| 137 | [Weak collections and JSON identity](137-weak-collections-and-json-identity.md) |
| 139 | [Atomics and BigInt intrinsics](139-atomics-and-bigint-intrinsics.md) |

## Values, text and internationalization

| Milestone | Specification |
| --- | --- |
| 028 | [Value operators](028-value-operators.md) |
| 036 | [Regular expression literals](036-regular-expressions.md) |
| 037 | [BigInt literals and arithmetic](037-bigint.md) |
| 056 | [BigInt bitwise operations](056-bigint-bitwise.md) |
| 068 | [Unicode regular expressions and match indices](068-unicode-regexp.md) |
| 069 | [Abstract equality](069-abstract-equality.md) |
| 070 | [Relational comparison](070-relational-comparison.md) |
| 071 | [Number special values](071-number-special-values.md) |
| 072 | [Arithmetic coercion](072-arithmetic-coercion.md) |
| 084 | [Regular expression backreferences](084-regexp-backreferences.md) |
| 086 | [String conversion and operations](086-string-operations.md) |
| 088 | [Date values and UTC conversion](088-date.md) |
| 089 | [Internationalization](089-internationalization.md) |
| 101 | [Global number functions and Math](101-global-number-and-math.md) |
| 103 | [URI encoding and decoding](103-uri-encoding.md) |
| 105 | [BigInt construction and width conversion](105-bigint-conversion.md) |
| 106 | [String construction and reverse search](106-string-construction.md) |
| 107 | [Date fields, mutation and formatting](107-date-attributes.md) |
| 108 | [String iteration and regular expression matches](108-string-iterators.md) |
| 112 | [Math intrinsic identity](112-math-intrinsics.md) |
| 120 | [Number and Boolean constructors](120-scalar-constructors.md) |
| 134 | [Regular expression prototype methods](134-regexp-prototype-methods.md) |
| 138 | [RegExp construction](138-regexp-constructor.md) |

## Benchmarks and optimization

| Milestone | Specification |
| --- | --- |
| 094 | [Benchmarks](094-benchmarks.md) |
| 096 | [Runtime performance](096-runtime-performance.md) |
| 098 | [Native numeric functions](098-native-numeric-functions.md) |
| 144 | [Automatic optimization and acceptance](144-automatic-optimization.md) |
| 145 | [Runtime tree shaking](145-runtime-tree-shaking.md) |
| 146 | [Runtime dependency graph and assembly](146-runtime-dependency-graph.md) |
| 147 | [Intrinsic protocols and public methods](147-intrinsic-protocols.md) |
| 148 | [Runtime cycle elimination](148-runtime-cycle-elimination.md) |
| 149 | [Automatic activation of intrinsic capabilities](149-automatic-intrinsic-demand.md) |

The Windows workspace launcher exercises multi-file TypeScript input, typed native GUI events, monitor selection, window placement, and EXE packaging together. [Example](../examples/workspace/main.ts)

Use a numbered spec to define observable behavior, compatibility, and acceptance cases. Add acceptance cases alongside the spec before implementing behavior. Record deliberate changes to the contract in the spec.
