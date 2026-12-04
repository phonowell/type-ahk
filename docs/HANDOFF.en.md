# type-ahk developer handoff

English · [中文](HANDOFF.md)

## Project goals

Compile TypeScript to readable, runnable AutoHotkey v2 scripts so that existing AHK projects can migrate one module at a time. The Windows workspace launcher exercises the whole toolchain. A global hotkey opens a native search panel, which launches and arranges the selected apps. The launcher can be distributed as an EXE. Reuse TypeScript, official AHK tools, and community libraries where possible. The repository uses the MIT license. [GitHub repository](https://github.com/phonowell/type-ahk) · [Specification index](../specs/README.md)

## Milestones

| Current deliverable | Verification and usage |
| --- | --- |
| Strict TypeScript semantics | All 1,208 eligible TypeScript 6.0.3 conformance cases pass, including 61 decorator cases. Windows differential tests verify runtime behavior separately. [Syntax coverage and reproduction](syntax-coverage.md) |
| Offline preview and installable packages | Download `playground.html` from CI or build the standalone HTML file. CLI project snapshots include installed package sources for offline editing. [Offline preview](../specs/012-offline-preview.md) · [Source packages and project snapshots](../specs/090-source-packages.md) |
| Automated npm releases | `0.0.1` created the npm package, and `0.0.2` used GitHub Actions trusted publishing. Each release increments the patch number. Pushing a tag triggers acceptance, npm publication, and the GitHub Release. [npm package](https://www.npmjs.com/package/type-ahk) · [v0.0.2 release](https://github.com/phonowell/type-ahk/releases/tag/v0.0.2) · [Release guide](release.md) |

<details>
<summary>Earlier milestones and acceptance records</summary>

| Milestone | Deliverable |
| --- | --- |
| [001 Native compiler foundation](../specs/001-native-compiler.md) | Multi-file modules, closures, control flow, basic values, typed calls, and source diagnostics. Baseline `8c43c86` passed [Ubuntu and Windows CI](https://github.com/phonowell/type-ahk/actions/runs/46822958784). |
| [002 Handwritten AutoHotkey libraries](../specs/002-native-libraries.md) | Named imports use signatures from adjacent `.d.ahk.ts` files. Generated `#Include` paths are relative to the output directory and deduplicated. The CLI supports `-o`. Passed [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/46825472496). |
| [003 Live compilation preview](../specs/003-live-preview.md) | `pnpm preview` serves a local HTML page that shows generated AHK or line-and-column diagnostics as you edit a single TypeScript file. Chromium checks covered live updates, recovery after fixing errors, and consecutive edits. |
| [004 Windows workspace launcher](../specs/004-workspace-launcher.md) · [005 Windows executable packaging](../specs/005-executable-packaging.md) | Ctrl+Alt+Space opens a native search panel. Selecting a workspace launches and arranges its windows. Windows CI builds the x64 EXE. |
| [006 Dense arrays](../specs/006-arrays.md) · [007 Records](../specs/007-records.md) · [011 Loops and string templates](../specs/011-loops-and-templates.md) | The workspace catalog uses TypeScript data definitions. Node and AutoHotkey share differential test fixtures. |
| [008 Runtime source locations](../specs/008-runtime-source-locations.md) · [009 Project configuration](../specs/009-project-configuration.md) | The CLI maps AHK runtime line numbers back to TypeScript and reads path aliases from `tsconfig.json`. |
| [010 Project preview](../specs/010-project-preview.md) · [012 Offline HTML preview](../specs/012-offline-preview.md) | The browser preview includes the complete workspace launcher example. Open `dist/playground.html` directly. Verified in Chromium with networking disabled. |
| [013 Browser project files](../specs/013-preview-project-files.md) | Open a local folder in the browser, choose an entry point, and download one AHK script or a ZIP with its libraries. |
| [014 Native automation API](../specs/014-native-automation-api.md) · [015 Module composition](../specs/015-module-composition.md) · [018 Arrow function values](../specs/018-function-expressions.md) | Expanded window, text, and file APIs. Added namespace access, re-exports, and typed callbacks for native libraries. |
| [016 Workspace layouts](../specs/016-workspace-layouts.md) · [017 Readable collection output](../specs/017-readable-output.md) | Layouts use the monitor under the pointer and relative rectangles. Large arrays and records wrap and preserve line mappings. |
| [019 Project aliases in the playground](../specs/019-preview-project-configuration.md) | The browser and CLI share path alias resolution. Changes to inherited configuration immediately update the AHK output or report import errors. |
| [020 TypeScript editing in the playground](../specs/020-typescript-editor.md) | The offline preview provides type-aware completion, hover types, project definition navigation, and diagnostics in the source. Each file retains its own undo history. |
| [021–025 Control flow and functions](../specs/README.md) | Ordinary loops, exceptions, nullish values, optional chains, default and rest parameters, spread, and destructuring. |
| [026–029 Classes, declarations, and value operators](../specs/README.md) | Classes, inheritance, enums, namespaces, default exports, short-circuit operators, bitwise operations, computed properties, and object enumeration. |
| [030–038 Suspension and runtime syntax](../specs/README.md) | The specs cover supported placements of `await` and `yield`, tagged templates, `var`, `using`, object accessors, sparse arrays, regex, BigInt, and string iteration. |
| [039–041 Suspension in loops](../specs/README.md) | `await` and `yield` work in branches, ordinary loops, array and string iteration, and key enumeration. Loop-local bindings and labeled jumps retain their semantics. |
| [042–044 Exception handling and iterator closing](../specs/README.md) | `try/catch/finally` spans `await` and `yield`. Exiting a suspended `for…of` loop closes its generator. |
| [045 Await and yield within expressions](../specs/045-suspended-expressions.md) | Operators, calls, property access, and collection construction can contain `await` or `yield`, preserving evaluation order and short-circuiting. |
| [046 Suspension in switch and labeled statements](../specs/046-suspended-branches.md) | Suspension works in `switch` discriminants, case expressions, case bodies, and labeled blocks. Fallthrough and cleanup on exit retain their semantics. |
| [047 Async generators and async iteration](../specs/047-async-generators.md) · [048 Resource disposal across suspension](../specs/048-async-disposal.md) | Async generator requests queue in order. The runtime supports `yield*` delegation, iterator closing in `for await…of`, and disposal on leaving an `await using` scope. |
| [049 Top-level await and module initialization](../specs/049-top-level-await.md) · [050 Module namespace values](../specs/050-module-namespace-values.md) | Importers wait for static dependencies to finish. Independent dependencies can interleave. Namespace values support computed access, re-exports, and live export reads. |
| [051 Dynamic module import](../specs/051-dynamic-import.md) · [052 Cyclic module evaluation](../specs/052-cyclic-modules.md) | Literal `import()` calls evaluate compiled modules on demand. Cyclic components preserve live bindings and notify outside importers once the entire component finishes or fails. |
| [053 Closures over loop bindings](../specs/053-loop-closures.md) · [054 Resource declarations in loop headers](../specs/054-loop-resources.md) | Closures retain the block binding of their own iteration. Loop headers can declare `using` and `await using` resources, which are disposed at the end of their respective scopes. |
| [055 Optional member calls](../specs/055-optional-member-calls.md) · [056 BigInt bitwise operations](../specs/056-bigint-bitwise.md) | Optional calls preserve the receiver and short-circuiting. BigInt supports arbitrary-width bitwise operations and signed shifts. |
| [057 User-defined iterator protocols](../specs/057-iterator-protocols.md) · [058 Iterable spread](../specs/058-iterable-spread.md) | Records and classes can provide synchronous or asynchronous iterators. Loops, generator delegation, and spread read iterators in the specified evaluation order. |
| [059 Iterable destructuring](../specs/059-iterable-destructuring.md) | Array patterns read the iterator on demand. Holes advance it without reading the value. Finishing a pattern early closes the iterator. |
| [060 Iterator result objects](../specs/060-iterator-result-objects.md) | Synchronous and asynchronous iteration can read `done` and `value` from class instances, including inherited accessors. |
| [061 Thenable resolution](../specs/061-thenable-resolution.md) | `await`, promise chains, and async return values can adopt a `then` method supplied by a record or class. Accessors, side-effect order, and first settlement retain their semantics. |
| [062 Computed dynamic imports](../specs/062-computed-import.md) | The compiler resolves string literals and finite unions to candidate modules. At runtime the argument selects a module for on-demand loading and reuse. |
| [063 Runtime classes](../specs/063-runtime-classes.md) | Each evaluation of a class expression or local class declaration creates a fresh class and prototype, with closure capture, dynamic inheritance, and `super` support. |
| [064 Private member checks](../specs/064-private-members.md) | `#name in value` checks whether the receiver has the initialized private element. Reads, writes, and calls check the private brand. |
| [065 Writes through super](../specs/065-super-writes.md) | Assignment, destructuring, or an update through `super` passes the current instance or class to an inherited setter. |
| [066 Computed class keys](../specs/066-computed-class-keys.md) | Computed names for fields, methods, and accessors are evaluated in class definition order. Bracket and dot access use the same member name. |
| [067 Suspension during class definition](../specs/067-suspended-class-definitions.md) | Heritage expressions and computed member names can suspend in the surrounding function, generator, or module and resume through static initialization. |
| [068 Unicode regular expressions and match indices](../specs/068-unicode-regexp.md) | The `u` and `v` flags support Unicode properties and sets. The `d` flag reports UTF-16 ranges for capture groups. |
| [069 Abstract equality](../specs/069-abstract-equality.md) | `==` and `!=` support booleans, numeric strings, BigInt, and objects that implement conversion protocols. |
| [070 Relational comparison](../specs/070-relational-comparison.md) | Strings are ordered by UTF-16 code units. BigInt and Number comparisons are exact. Objects are converted from left to right. |
| [071 Number special values](../specs/071-number-special-values.md) | Division, remainder, and exponentiation handle `NaN`, infinities, and signed zero. Related predicates and `Object.is` are supported. |
| [072 Arithmetic coercion](../specs/072-arithmetic-coercion.md) | Arithmetic converts operands in evaluation order, supports string concatenation and `Number()`, and throws on mixed BigInt arithmetic. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46884906885). |
| [073 Suspension in destructuring](../specs/073-suspended-destructuring.md) | `await` and `yield` work in destructuring defaults, computed keys, and assignment targets. Resuming continues from the same iterator. Early exit closes iterators from the innermost outward. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46886012339). |
| [074 JSON module import attributes](../specs/074-json-import-attributes.md) | The CLI and offline preview support default JSON imports, re-exports, and dynamic imports with `with` options. Imports of the same file share one default value. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46887537620). |
| [075 Project-based dynamic imports](../specs/075-project-dynamic-imports.md) | The CLI and offline preview bundle the candidates for runtime string imports according to project configuration. Modules initialize on demand and are reused. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46888854797). |
| [076 Standard class decorators](../specs/076-standard-decorators.md) | Class replacement, method wrapping, Symbol members, accessors, and private fields support standard decoration and initialization. Subclasses can read and override inherited metadata. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46892114130). |
| [077 Object prototypes](../specs/077-object-prototypes.md) | Plain records support getting and setting prototypes, inherited accessors, prototype-chain enumeration, and cycle detection. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46893592327). |
| [078 Record property descriptors](../specs/078-property-descriptors.md) | Plain records support defining and reading property descriptors. Assignment, deletion, spread, rest destructuring, and enumeration observe descriptor flags. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46894815805). |
| [079 Class prototype reflection](../specs/079-class-prototypes.md) | `Class.prototype` and `Object.getPrototypeOf` preserve prototype identity. `Object.hasOwn` distinguishes ownership of class fields, methods, accessors, and Symbol members. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46895711213). |
| [080 Built-in value prototype reflection](../specs/080-built-in-prototypes.md) | `Object.getPrototypeOf` supports primitives, arrays, functions, regex objects, and promises. `Object.hasOwn` supports sparse arrays and UTF-16 string indices. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46896720547). |
| [081 Fixed targets in wildcard path aliases](../specs/081-fixed-path-aliases.md) | Runtime strings can match a fixed target while preserving exact aliases, wildcard prefixes, and substitution order. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46898279130). |
| [082 Static JSON namespace imports](../specs/082-json-namespace-imports.md) | Static namespace imports, re-exports, and dynamic imports share one JSON namespace. The offline editor checks the field types of `default` and navigates to the JSON source. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46899958005). |
| [083 Prototype mutation on class objects](../specs/083-class-prototype-mutation.md) | Changing the prototype of a compatible class object redirects member access and `instanceof` for existing instances. Own data and private elements are preserved. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46901128074). |
| [084 Regular expression backreferences](../specs/084-regexp-backreferences.md) | Numeric and named backreferences match the empty string when their group did not participate, preserving capture numbering, indices, and the original expression. Passed [Windows differential tests](https://github.com/phonowell/type-ahk/actions/runs/46901725059). |
| [085–089 Built-in values](../specs/README.md) | `Map`, `Set`, strings, fixed-length `SharedArrayBuffer`, `Date`, and `Intl` backed by Windows ICU. |
| [090 Installable source packages](../specs/090-source-packages.md) | The compiler loads pnpm-installed TypeScript source packages and transitive dependencies through `exports`, packages native libraries, and exports project snapshots for offline editing. |
| [091 Array methods](../specs/091-array-search-and-reduction.md) · [092 Byte arrays](../specs/092-byte-arrays.md) | Node and Windows fixtures compare sparse array methods and fixed-length binary views. [Runtime coverage](runtime-coverage.md) |
| [093 Embedded JavaScript packages](../specs/093-embedded-javascript-packages.md) | The optional engine bundles installed JavaScript dependencies and runs them from a script or a relocated EXE. |

Milestone acceptance commit `67d2511` passed independent Ubuntu and Windows CI runs twice. The HTML and EXE artifacts were byte-for-byte identical across the two runs. The Windows runner opened and arranged Notepad, Paint, and File Explorer. It also ran the AHK exported from the preview and the EXE after moving it to another directory. [Acceptance and downloads](https://github.com/phonowell/type-ahk/actions/runs/46832841234) · [Independent rerun](https://github.com/phonowell/type-ahk/actions/runs/46833234746)

</details>

- The library entry point `compile({ entry, output })` returns generated script text or source diagnostics. If omitted, `output` defaults to a same-name `.ahk` file beside the entry. The CLI writes UTF-8 with a BOM and preserves existing output when compilation fails. [Library entry point](../src/index.ts) · [CLI](../src/cli.ts)
- `type-ahk/ahk` provides declarations for hotkeys, timers, text, files, and windows. The generated script calls AHK v2 built-ins. [Type declarations](../types/ahk.d.ts)
- The CLI uses a fixed strict TypeScript profile. The acceptance specs define supported files, values, and language semantics. [Specification index](../specs/README.md)

## Setup and acceptance

From the repository root, use Node.js 22 or later and the pnpm version specified in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm test
node dist/cli.js examples/workspace/main.ts -o examples/workspace/workspace.ahk
```

Run the generated `workspace.ahk` on Windows and press **Ctrl+Alt+Space**. Choose Write or Sketch to arrange the configured apps on the monitor under the pointer. Edit the TypeScript catalog to add your own workspaces. [Workspace catalog](../examples/workspace/catalog.ts)

Run `pnpm preview` and open the URL printed in the terminal. To build a standalone file you can share, run `pnpm run preview:build` and open `dist/playground.html`. The browser worker and the CLI share the compiler. [Preview entry point](../preview/index.html)

| Check | Coverage |
| --- | --- |
| Compiler, CLI, and preview | Dependency initialization, deterministic output across directories, diagnostics, output preservation on failure, native library resolution, and equivalent preview and CLI output. [Compiler tests](../test/compiler.test.js) · [Preview tests](../test/preview.test.js) |
| Native Windows execution | GitHub Actions uses AutoHotkey v2.0.33 x64 to verify timers, native APIs, global hotkeys, search and keyboard input, app window positions, and execution of a relocated EXE. [Runtime fixtures](../test/windows.js) · [Workflow](../.github/workflows/ci.yml) |
| Published package | Run `pnpm pack`, install the tarball with pnpm in a separate directory, and compile a multi-file example with the packaged CLI. [Package entry point and file list](../package.json) |

On a Windows runner, set `AHK_EXE` to the AutoHotkey v2 executable path and run `pnpm run test:windows`. Development can run on macOS or Linux, with Windows CI verifying the generated scripts. [Workflow](../.github/workflows/ci.yml)

### Regression workflow for compiler changes

1. Group fixes by shared semantics. Establish the expected behavior with a minimal Node.js example, then cover variants that use the same lowering or runtime path. For `this.value++`, check that the receiver and computed key each evaluate once, that the getter and setter run in order, and that the expression returns the old value. Cover `super`, access through `any`, and array indexes in the same batch. [Member update fixture](../test/fixtures/member-updates/scenario.ts)
2. Run the relevant conformance directories while iterating. Check out the TypeScript corpus as described in the coverage report. Build after each change, then pass the relevant subdirectory to the runner. In one local measurement, the two decorator directories below covered 61 eligible cases in about 3.5 seconds combined. The full corpus took about 47 seconds. Both timings exclude the build. [Syntax coverage and corpus setup](syntax-coverage.md)

   ```sh
   pnpm run build
   corpus=/tmp/typescript-v6.0.3/tests/cases/conformance
   node test/syntax-conformance.js "$corpus/decorators" > /tmp/type-ahk-decorators.json
   node test/syntax-conformance.js "$corpus/esDecorators" > /tmp/type-ahk-es-decorators.json
   ```

3. Compare actual AHK output on Windows early. After building, run `node test/windows.js` directly on Windows with `AHK_EXE` set to run the runtime differential suite first. Once the batch is ready, run the full conformance corpus, `pnpm test`, and Windows acceptance. One Windows acceptance job took 3 minutes 11 seconds, including 1 minute 45 seconds for its initial `pnpm test` step. A follow-up improvement to the test tooling is selecting Windows differential cases by name to shorten the feedback loop. [Windows differential runner](../test/windows.js) · [CI timing sample](https://github.com/phonowell/type-ahk/actions/runs/47252615947/job/144771902898)

## Where to make changes

| Responsibility | Entry points |
| --- | --- |
| TypeScript compiler options, module graph, and dynamic imports | [program.ts](../src/frontend/program.ts) · [modules.ts](../src/frontend/modules.ts) · [module-namespaces.ts](../src/frontend/module-namespaces.ts) |
| Installed package resolution, disk compilation, and preview snapshots | [module-specifiers.ts](../src/frontend/module-specifiers.ts) · [disk-compiler.ts](../src/disk-compiler.ts) · [preview-project.ts](../src/preview-project.ts) |
| Handwritten AHK library declarations and paths | [libraries.ts](../src/frontend/libraries.ts) |
| TypeScript symbols, native bindings, and type restrictions | [bindings.ts](../src/frontend/bindings.ts) · [values.ts](../src/frontend/values.ts) |
| Module lowering entry point and shared scope | [lower.ts](../src/frontend/lower.ts) · [context.ts](../src/frontend/lowering/context.ts) |
| Statements, expressions, assignments, and destructuring | [statements.ts](../src/frontend/lowering/statements.ts) · [expressions.ts](../src/frontend/lowering/expressions.ts) · [assignments.ts](../src/frontend/lowering/assignments.ts) |
| Functions, classes, and objects | [functions.ts](../src/frontend/lowering/functions.ts) · [classes.ts](../src/frontend/lowering/classes.ts) · [records.ts](../src/frontend/lowering/records.ts) |
| Calls, member access, and optional chains | [calls.ts](../src/frontend/lowering/calls.ts) · [members.ts](../src/frontend/lowering/members.ts) |
| Async functions, generators, and suspendable loops | [suspension.ts](../src/frontend/lowering/suspension.ts) · [suspended-loops.ts](../src/frontend/lowering/suspended-loops.ts) |
| AHK target representation and emission | [ahk.ts](../src/ahk.ts) · [emit.ts](../src/backend/emit.ts) |
| Diagnostic source positions and CLI output | [diagnostic.ts](../src/frontend/diagnostic.ts) · [cli.ts](../src/cli.ts) |
| Live preview | [Page](../preview/index.html) · [Code editor](../preview/code-editor.js) · [Browser compilation](../preview/worker.js) · [TypeScript language service](../src/frontend/editor-service.ts) |

- AHK identifiers are case-insensitive. The compiler allocates names by TypeScript symbol and resolves case collisions across each project. [Symbol allocation](../src/frontend/bindings.ts)
- AHK v2 functions writing to module variables need an explicit `global`. Windows fixtures cover closures, callback parameters, and function object lifetimes. Rerun the relevant fixtures when changing these areas. [Function lowering](../src/frontend/lowering/functions.ts) · [Windows fixtures](../test/windows.js)
- The frontend and preview use the TypeScript 6.0.3 JavaScript Compiler API, including `createProgram`, the AST, and the type checker. A move to TypeScript 7 requires migrating these calls and rerunning conformance and Windows acceptance. [TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TypeScript 7.1 API details](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/)

## Follow-up work

- The coverage reports list supported syntax, tested runtime APIs and known gaps. [TypeScript syntax coverage](syntax-coverage.md) · [ECMAScript runtime coverage](runtime-coverage.md)
- thqby's AHK declarations are a candidate source of types. Verify conversion quality on a small sample and clarify how to distribute declarations from the LGPL-3.0 upstream project. [Upstream declarations](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/syntaxes/ahk2.d.ahk) · [License](https://github.com/thqby/vscode-autohotkey2-lsp/blob/main/LICENSE)
- Reuse existing native libraries where possible, refer to `ahkpm` for dependency installation, and use the official Ahk2Exe for EXE packaging. Compare collection behavior between Node and AHK, starting with indexing, out-of-bounds access, and callbacks. [AHK community libraries](https://github.com/thqby/ahk2_lib) · [ahkpm](https://ahkpm.dev/) · [Ahk2Exe](https://github.com/AutoHotkey/Ahk2Exe)
