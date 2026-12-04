# 090 · Installable source packages

A library can publish strict ESM TypeScript source through the root and subpath entries in its `package.json` `exports`. Install it with pnpm and import its public entry by package name. TypeScript's bundler resolver selects the entry. The compiler follows its implementation and dependencies from the importing file, including packages with scoped names and pnpm-linked packages. A type-only import adds no runtime module. When a package source is reached through multiple imports, its module initializes once.

By default, runtime imports require a supported `.ts` or `.json` implementation. Declaration-only entries, JavaScript implementations and Node built-in modules produce a diagnostic at the use site. Literal and finite-string dynamic imports can target installed packages. Unrestricted dynamic imports continue to discover project files and aliases. The opt-in JavaScript engine follows [spec 093](093-embedded-javascript-packages.md).

Packages can ship handwritten AutoHotkey v2 functions alongside their TypeScript source. Relative `.ahk` imports and adjacent declaration files follow [spec 002](002-native-libraries.md). The generated script can use the installed files in place. The EXE embeds its native includes.

`type-ahk <entry.ts> --preview-project [-p <tsconfig.json>] [-o <file.json>]` captures the project files read during a successful compilation, including installed dependency sources, manifests and native includes. The default destination replaces `.ts` with `.preview.json`. A destination that would overwrite an input is rejected. Open the JSON file in the offline playground to edit its sources and compile with the captured dependencies. The snapshot preserves relative paths and pnpm links between captured files. Downloading AHK in the playground preserves the paths to its native libraries.

| ID | Expected behavior |
| --- | --- |
| PK1 | A separate consumer installs packed libraries with pnpm. It imports root and subpath entries and a transitive package, and observes shared initialization and lazy package loading. |
| PK2 | Unusable package implementation targets identify the source import. Hidden subpaths and missing packages report TypeScript diagnostics. |
| PK3 | An offline snapshot of the consumer opens and recompiles with equivalent AHK, supports definition lookup and includes its native library in the download. Windows runs the downloaded script after the original consumer is removed. Relative imports from a linked entry file resolve beside the selected entry. |
| PK4 | Windows runs the installed consumer's generated AHK and the relocated EXE after the consumer directory is removed. |
