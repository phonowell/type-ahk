# 010 · Project preview

The live preview offers a Hotkey example and the complete Windows workspace launcher. Select an example, choose the file to edit, and see the entry's generated AutoHotkey script.

- Each example maintains its edits while the page is open, including when switching files or examples. The workspace launcher demonstrates relative TypeScript imports and handwritten AHK libraries.
- TypeScript edits use the same compiler, dependency order and diagnostics as file-based compilation. The editor can show the AHK library files alongside TypeScript. The generated output references handwritten libraries with `#Include`.
- The compiler sees the project snapshot provided by the page, standard TypeScript libraries and built-in AHK declarations. It does not load sources from the host project. Diagnostics use project-relative filenames.

| ID | Expected behavior |
| --- | --- |
| B1 | The workspace example generates the same output as the CLI, including its native libraries. Changing the catalog updates the output while editing a different file preserves the catalog edit. |
| B2 | A broken dependency reports its project-relative source path and coordinates. Fixing the file restores the output. |
| B3 | Sibling modules and nested library files from the snapshot resolve. Absolute host paths and paths outside the snapshot cannot supply source files. |
