# 019 · Project aliases in the playground

The playground loads JSON files from the chosen folder alongside TypeScript and AHK. For each selected entry it discovers the nearest `tsconfig.json` and applies local path aliases using the same rules as the CLI.

- Relative `extends` configurations resolve from the selected folder snapshot. Config changes in the editor are applied to the next compilation.
- Invalid JSON or missing base configs report their project-relative paths. The browser reads configuration files from the selected folder and bundled declarations.

| ID | Expected behavior |
| --- | --- |
| J1 | An offline project with an inherited alias produces matching code in the browser and CLI. |
| J2 | Editing a config to remove an alias reports the missing import. Repairing it restores compilation, with no access to host configuration. |
