# 005 · Windows executable packaging

`type-ahk <entry.ts> --exe [-o <path.exe>]` builds a standalone x64 Windows executable with the official [Ahk2Exe converter](https://github.com/AutoHotkey/Ahk2Exe). The default output replaces the entry's `.ts` extension with `.exe`. A relative `-o` resolves from the caller's working directory, and its parent directory must already exist.

- Run the command on Windows with `AHK2EXE` set to the converter's executable path and `AHK_EXE` set to the AutoHotkey v2 x64 executable that serves as the base. The CLI uses those tools without invoking a shell or downloading anything.
- Packaging compiles TypeScript and includes local handwritten AHK libraries, then passes the resulting script to Ahk2Exe. The executable carries the script and its AHK includes and can run from another directory without a separate AutoHotkey installation. Any external files the script opens at runtime still need to be supplied.
- A build using `openWebView()` embeds the page directory and Microsoft loader. The target still needs the installed WebView2 Runtime. The CI workspace artifact includes `workspace-webview.exe`. [WebView2 spec](095-webview.md)
- Usage errors exit with status 2. Compilation and packaging failures exit with status 1, print diagnostics and preserve any prior destination file. Temporary build files are removed. Successful builds leave the requested executable.
- CI builds the reference workspace launcher and publishes it as a workflow artifact. The runtime acceptance job drives the script build and a relocated executable build against the same controlled GUI processes.

| ID | Expected behavior |
| --- | --- |
| E1 | The workspace fixture builds to an EXE in a path containing spaces. The relocated EXE runs the full search and window layout acceptance after its generated script and libraries are removed. |
| E2 | Invalid flags, unsupported platforms, missing tool configuration and a failed conversion keep an existing output intact. |
| E3 | CI builds the unmodified TypeScript workspace catalog into a downloadable Windows x64 executable. |
