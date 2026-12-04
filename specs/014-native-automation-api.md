# 014 · Native automation API

`type-ahk/ahk` exposes typed AutoHotkey v2 built-ins for common desktop tasks.

| Task | Bindings |
| --- | --- |
| Timing and actions | `Hotkey`, `SetTimer`, `Sleep`, `Send`, `Run`, `RunWait`, `ExitApp` |
| Text and files | `MsgBox`, `FileAppend`, `FileRead`, `InStr`, `StrLen` |
| Windows | `WinExist`, `WinWait`, `WinActivate`, `WinGetTitle`, `WinGetMinMax`, `WinRestore`, `WinMove` |
| Runtime values | `A_ComSpec`, `A_ScriptDir`, `A_ScreenWidth`, `A_ScreenHeight`, `A_TickCount` |

- Aliases preserve the native binding's behavior. Calls use AutoHotkey's defaults for omitted trailing arguments and follow its documented matching and error behavior. `InStr` returns a one-based position or zero.
- Native numeric results enter the TypeScript value model as floats. Integer parameters such as pixels, durations and numeric window handles convert back to AHK integers. Window selectors can be provided as a string or a numeric handle at each call site.
- Native runtime values are read-only in TypeScript and are read at each use. Native functions are called directly.
- `RunWait` waits for the launched process and returns its signed exit code. A launch failure throws a native error. The binding accepts the native optional working directory and options.
- Native signatures declare integer conversion by parameter name with `@ahkInteger`. Compiler lowering reads the annotation from the same declaration used by the editor and the type checker.
- Native GUI constructors and instance methods preserve AutoHotkey object identity and method receivers. Event callbacks receive the emitting native object, and the same callback can be removed with the native `OnEvent` removal option. Readable and writable properties follow the native object's behavior.
- `outNumber()` creates a numeric output slot. Its `value` starts as `undefined`. Passing a slot to a parameter annotated with `@ahkOut` lets AutoHotkey write through a `VarRef`. Reads after the call see the written value as a TypeScript number. `MonitorGet` and `MonitorGetWorkArea` support these slots. Pass `undefined` to skip an output before a requested one.
- Native `Buffer`, `NumGet`, and `DllCall` expose typed memory and system calls. `DllCall(target, returnType, ...arguments)` takes pairs of a native type and its value. Numeric scalar arguments convert to the declared native representation. Native pointers use the opaque `NativePointer` type and pass through as pointer-sized integers without conversion through TypeScript `number`. The literal `0` represents a null pointer argument. `Buffer` retains its native identity and can supply its address without copying.

| ID | Expected behavior |
| --- | --- |
| V1 | Native variables, string search and a UTF-8 file read run from generated output on Windows. |
| V2 | A script finds a controlled GUI window, passes its numeric handle to native calls and moves the window to the requested pixels. |
| V3 | Invalid arguments, writing a native variable, and use of a native function as a standalone value produce source diagnostics. |
| V4 | A shell-style TypeScript function calls `RunWait` directly and observes exit codes 0 and 7. A missing executable throws. |
| V5 | TypeScript creates a window and button, reads and updates a text field, and receives a click from the native control. Removing the same callback prevents subsequent delivery. |
| V6 | TypeScript reads monitor bounds and work area through numeric output slots. Reusing a slot observes the latest write. |
| V7 | TypeScript calls Win32 with a native buffer and reads the output. A module handle and function address round-trip between DLL calls without conversion through a float. |
