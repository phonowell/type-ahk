# 009 · Project configuration

For file-based compilation, type-ahk searches upward from the entry file for the nearest `tsconfig.json`. Pass `--project <file>` or `-p <file>` to choose a different config, or set `project` when calling the library. Relative config arguments resolve from the caller's working directory.

- The compiler uses the selected config's `compilerOptions.paths` for local TypeScript aliases. JSON with comments and TypeScript's `extends` syntax are supported. A mapping target is relative to the config that defined it.
- The entry and its imports determine which source files compile. The compiler maintains its strict TypeScript options and AHK runtime contract. Import handwritten AHK libraries by relative path. The built-in `type-ahk/ahk` declaration is always available.
- Config read and parse failures and malformed path substitutions return source diagnostics and leave previous CLI output intact. A project without a config can still compile relative TypeScript imports. The editor preview creates an isolated snippet without project discovery.

Spec 019 adds [configuration discovery inside a selected browser project](019-preview-project-configuration.md).

| ID | Expected behavior |
| --- | --- |
| C1 | The compiler discovers the nearest config and resolves inherited wildcard and exact aliases. The source graph includes each aliased file once. |
| C2 | `-p` overrides discovery and invalid config files are diagnosed at their original paths. Existing output is preserved on failure. |
| C3 | Config options cannot relax the compiler's strict type checks or replace the built-in AHK declarations. |
