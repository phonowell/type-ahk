# 003 · Live compilation preview

`pnpm preview` builds the compiler and serves a local HTML page. Open the URL printed by the command on macOS, Linux, or Windows.

- The page starts with an editable TypeScript example and automatically compiles it to AutoHotkey v2. Subsequent edits compile automatically after a short pause. The result is the script produced by the same compiler as the CLI.
- The first version compiles a single `preview.ts` in memory with the standard TypeScript library and `type-ahk/ahk` declarations. Project files and handwritten `.ahk` libraries are available through the CLI.
- The preview shows output only for the latest edit. On failure it displays the diagnostic code, message, and the source location when available. Fixing the source restores the output automatically. Successful results can be copied.
- The local server compiles text without writing or executing the script. The editor and compiler work without an Internet connection after dependencies have been installed.

Spec 010 extends the preview with [multiple project files](010-project-preview.md).

| ID | Expected behavior |
| --- | --- |
| P1 | Opening the page compiles the example. Replacing its string immediately updates the AHK preview without a manual build. |
| P2 | A type error shows its source line and column and clears generated output. Fixing it restores valid output. After rapid edits, the output matches the last edit. |
| P3 | The preview and CLI produce identical text for equivalent single-file input, excluding the CLI's BOM. The preview cannot read or import local project source files. |
