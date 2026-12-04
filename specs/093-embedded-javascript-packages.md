# 093 · Embedded JavaScript packages

The CLI and disk-based `compile()` API automatically handle static named and default imports of callable exports from local JavaScript files and installed JavaScript packages. TypeScript checks the caller using the module's declarations or types inferred from its source and JSDoc. TypeScript's extension substitution still applies: when `./foo.js` resolves to `foo.ts`, the compiler lowers that TypeScript file to AHK. Otherwise a resolved `.js`, `.mjs` or `.cjs` implementation and its dependencies join one bundle, evaluated by a private QuickJS context the first time an imported function is called. Subsequent calls reuse the context and module state.

Projects that rely on the JavaScript bridge build through the CLI or disk API. The offline preview and its project snapshots require modules the browser compiler can lower directly and report unsupported JavaScript imports.

The synchronous bridge copies strings, booleans, finite numbers, null, undefined, dense arrays and plain records. A call returns its copied result or throws an error containing the JavaScript error message. Complex object identity, shared mutable objects, promises, DOM APIs, Node APIs and native addons are outside this interface. Unsupported imports and bundling failures identify the TypeScript import site.

Scripts load `type-ahk-js.dll` next to the `.ahk` file. For `--exe`, the CLI takes the DLL from `TYPE_AHK_JS_DLL` at build time and embeds it with the script. The EXE extracts the DLL and loads it on first use. A build without JavaScript package imports needs no DLL. The DLL uses a pinned QuickJS-NG version and includes its license as a resource.

| ID | Expected behavior |
| --- | --- |
| JS1 | A project installs two pure JavaScript packages with pnpm, including a transitive dependency. TypeScript calls an imported function and observes state shared across calls. |
| JS2 | The bridge round-trips values and propagates a JavaScript exception. A package relying on a Node built-in produces a compile diagnostic at its import. |
| JS3 | The compiled x64 Windows EXE runs after relocation without the original sources, dependencies, compiler or an installed JavaScript engine. |
| JS4 | Local JavaScript imports work with an explicit or omitted `.js` suffix. Type checking uses JSDoc without a separate declaration file. A matching TypeScript source takes priority and needs no JavaScript bridge. |
