# 013 · Open and export projects in the browser

The offline playground can open a folder that the user selects. It keeps its relative `.ts` and `.ahk` paths, including native declaration files. It skips dependency, build and version-control directories. Pick the entry and any file to edit.

- Folder contents and edits stay in the browser. Compiling a folder follows the preview's supported language and relative import rules.
- **Download script** exports the current successful compile. For a project with handwritten AHK files it downloads a ZIP with the generated script and those files in their relative layout. A project without handwritten AHK files downloads an `.ahk` file directly.
- The script and exported libraries use UTF-8 with BOM. The playground leaves the original folder untouched.

| ID | Expected behavior |
| --- | --- |
| D1 | Open a test folder, switch entry, edit a dependency and download output without a network connection. |
| D2 | The workspace ZIP includes the generated script and the handwritten AHK libraries at the paths required by `#Include`. A browser download from the Hotkey example yields a single AHK file. |
