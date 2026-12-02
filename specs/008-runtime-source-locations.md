# 008 · Runtime source locations

Use `type-ahk <entry.ts> --source-map [-o <path.ahk>]` to generate a script with an inline line map. When AutoHotkey reports a line in that generated file, run `type-ahk --locate <path.ahk> <line>` to print the original TypeScript path, line and column.

- A generated executable statement maps to the start of its source statement. An inline arrow's expression body maps to the start of the expression. The map preserves the source file across module boundaries.
- Map entries use the output directory as the base for relative source paths. Line numbers and columns start at 1. Includes, generated runtime helpers and structural lines without a TypeScript origin are unmapped. For helper errors, use a generated caller line from the AutoHotkey stack. Handwritten AHK reports its own locations.
- The API accepts `compile({ entry, output, sourceMap: true })` and returns a structured `sourceMap` on success. The API's code is the same with or without the map. The CLI places the map in comments at the end of the script so it travels with that script.
- `--locate` exits with status 1 for a missing map or an unmapped line. Invalid arguments exit with status 2. Line maps apply to generated `.ahk` files.

| ID | Expected behavior |
| --- | --- |
| M1 | The map resolves declarations, nested callbacks and imported files to their TypeScript positions across equivalent checkout layouts. |
| M2 | Running AutoHotkey supplies an actual failing line in a generated script. The CLI resolves that line to the original erroring statement. |
| M3 | A relocated script and its sources resolve through relative map paths. Missing, unmapped or invalid inputs get the documented exit status. |
