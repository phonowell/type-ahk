# 012 · Offline HTML preview

`pnpm run preview:build` creates `dist/playground.html`. Open it directly in a modern browser or host the file on a static site. `pnpm preview` serves the same file locally.

- The single file includes the editor, example projects, TypeScript declarations and compiler. A browser worker compiles the in-memory project so the editor stays responsive. Opening the file and compiling require no network or Node.js.
- Example switching, edits, diagnostics and latest-edit behavior follow the project preview spec.
- CI publishes `playground.html` as the `type-ahk-playground` workflow artifact.

| ID | Expected behavior |
| --- | --- |
| H1 | Opening the file directly with networking disabled compiles both examples and updates the output after edits. |
| H2 | The bundled worker produces the same workspace output as the CLI and reports errors at their project-relative TypeScript source. |
