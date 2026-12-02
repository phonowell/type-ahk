# 020 · TypeScript editing in the playground

The offline playground uses a code editor for project files. TypeScript completion, hover and definition navigation use the bundled TypeScript compiler, declarations and the selected entry's project aliases. The compiler reports TypeScript and lowering errors in the AHK panel and marks their source locations in the open file.

| ID | Expected behavior |
| --- | --- |
| E1 | Opening the single HTML file offline provides line numbers, TypeScript syntax highlighting, search, bracket pairing and undo. Switching files preserves their edits and undo history. |
| E2 | Typing a member name or pressing Ctrl+Space offers completions from the current TypeScript code, including project imports and the bundled AHK API. Hover shows the inferred type or signature. |
| E3 | F12 opens a definition in the current project, including definitions reached through path aliases and handwritten library declarations. |
| E4 | Editing a source file updates compiler errors and their markings. Markings follow the file picker and disappear when the current compilation succeeds. Generated code is available through the existing preview, copy and download controls. |
