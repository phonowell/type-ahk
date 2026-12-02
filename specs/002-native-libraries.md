# 002 · Handwritten AutoHotkey libraries

## Imports

A TypeScript module can call functions from a local AutoHotkey v2 library using a named import.

```ts
import { DescribeWindow as describe } from './windows.ahk'
```

The adjacent `windows.d.ahk.ts` declares the signatures TypeScript checks.

```ts
export declare function DescribeWindow(title: string): string
```

- Runtime imports use a relative path ending in `.ahk` and named function declarations exported under their AHK names. TypeScript aliases apply at the call site. Type-only imports and specifiers erase. Default, namespace and side-effect imports are outside this milestone.
- Call the imported function directly. The existing runtime value rules apply and arguments pass through as AHK values. Implement integer conversion and other AHK-specific adaptation in the library.
- Library functions share AHK's case-insensitive namespace. Exported function names use ASCII letters, digits and underscores, start with a letter or underscore, and reserve the `ts_` prefix for generated bindings. The compiler diagnoses conflicting names among imported functions. Avoid names occupied by AutoHotkey itself.
- The compiler checks the TypeScript declaration and the library file's presence. AutoHotkey validates the implementation when it loads the script. Libraries may define helper functions. Top-level initialization and directives that alter the generated script's behavior are outside the supported library contract.

## Generated script

- Each library reached by a runtime import emits one `#Include` before generated TypeScript statements. Module resolution starts at the file containing the import. The output path in the directive is relative to the generated script's directory.
- The CLI uses its actual output location, including `-o`. Library callers writing the script elsewhere supply `compile({ entry, output })`. Omitting `output` assumes the same location as the CLI default. The API only returns text.
- Keep the generated script and libraries in the same relative layout when moving them. Output paths and library paths must share a Windows volume. Spaces and Unicode are supported. Path characters incompatible with Windows or the AHK include directive produce an import diagnostic.
- A missing implementation or an output path that would overwrite a library produces `AHK1005` at the import specifier. A missing declaration file or an incompatible call produces a TypeScript diagnostic. Unsupported import forms and bindings produce source diagnostics.

## Acceptance

| ID | Expected behavior |
| --- | --- |
| L1 | A module imports a native function under an alias. Windows executes the CLI output from a different directory and prints the imported function's return value. |
| L2 | Two TypeScript modules import the same library via different relative paths. The script contains one include and both calls work. A type-only import emits no include. |
| L3 | Missing declarations, missing implementations, type errors, invalid runtime imports and a conflicting output path identify the relevant TypeScript source. Compilation failure preserves existing CLI output. |
| L4 | Equivalent directory layouts produce identical output and include paths use the custom output directory when supplied. |
