# 014 · Native automation API

`type-ahk/ahk` exposes typed AutoHotkey v2 built-ins for common desktop tasks.

| Task | Bindings |
| --- | --- |
| Timing and actions | `Hotkey`, `SetTimer`, `Sleep`, `Send`, `Run`, `ExitApp` |
| Text and files | `MsgBox`, `FileAppend`, `FileRead`, `InStr`, `StrLen` |
| Windows | `WinExist`, `WinWait`, `WinActivate`, `WinGetTitle`, `WinGetMinMax`, `WinRestore`, `WinMove` |
| Runtime values | `A_ScriptDir`, `A_ScreenWidth`, `A_ScreenHeight`, `A_TickCount` |

- Aliases preserve the native binding's behavior. Calls use AutoHotkey's defaults for omitted trailing arguments and follow its documented matching and error behavior. `InStr` returns a one-based position or zero.
- Native numeric results enter the TypeScript value model as floats. Integer parameters such as pixels, durations and numeric window handles convert back to AHK integers. Window selectors can be provided as a string or a numeric handle at each call site.
- Native runtime values are read-only in TypeScript and are read at each use. Native functions are called directly.

| ID | Expected behavior |
| --- | --- |
| V1 | Native variables, string search and a UTF-8 file read run from generated output on Windows. |
| V2 | A script finds a controlled GUI window, passes its numeric handle to native calls and moves the window to the requested pixels. |
| V3 | Invalid arguments, writing a native variable, and use of a native function as a standalone value produce source diagnostics. |
