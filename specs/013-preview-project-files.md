# 013 · Open and export projects in the browser

The offline playground can open a folder that the user selects. It keeps its relative `.ts` and `.ahk` paths, including native declaration files. It skips dependency, build and version-control directories. Pick the entry and any file to edit.

- Folder contents and edits stay in the browser. Compiling a folder follows the preview's supported language and relative import rules.
- **Download script** exports the current successful compile. For a project with handwritten AHK files it downloads a ZIP with the generated script and those files in their relative layout. A project without handwritten AHK files downloads an `.ahk` file directly.
- The script and exported libraries use UTF-8 with BOM. The playground reports path collisions on Windows before creating a download and leaves the original folder untouched.

| ID | Expected behavior |
| --- | --- |
| D1 | Open a test folder, switch entry, edit a dependency and download output without a network connection. |
| D2 | A project ZIP includes the script and handwritten libraries at the paths required by `#Include`. Windows runs an exported fixture with a Unicode handwritten library. The bundled TypeScript examples download a single AHK file each. |
