# 004 · Windows workspace launcher

The launcher constructs its search window, registers its events, and queries monitor geometry through typed AutoHotkey bindings in TypeScript. Windows acceptance exercises the TypeScript launcher and its relocated executable.

The reference application in `examples/workspace` compiles through the regular type-ahk CLI and runs with AutoHotkey v2 on Windows. Its TypeScript modules contain the workspace catalog, matching rules, native palette, and Win32 window operations.

- **Ctrl+Alt+Space** opens a native palette on the target display and focuses its search field. Opening the palette again clears the previous query. A hotkey pressed during workspace setup opens the palette once setup finishes. [Monitor selection](016-workspace-layouts.md)
- The search uses a case-insensitive substring of the workspace name and app keywords. An empty query shows all workspaces in catalog order. The first result is selected automatically. Up and Down change the selection, Enter or a double-click opens the selected workspace, and Escape dismisses the palette. An empty result list shows a status message.
- The initial catalog contains **Write** (Notepad and File Explorer) and **Sketch** (Paint and File Explorer). The first app occupies the left half of the target display's work area and the second occupies the right half.
- For each app, the launcher reuses the first visible window matching its selector. Otherwise it starts the configured command and waits up to five seconds for a matching window. It restores minimized or maximized windows before arranging them. If a window cannot be found or moved, the launcher identifies the affected app and keeps any successfully arranged windows.
- The notification-area icon offers **Open workspaces** and **Exit**.

| ID | Expected behavior |
| --- | --- |
| W1 | An external process sends the global hotkey. The native window opens with an active search field and shows the configured workspaces. |
| W2 | Typing filters the results. Escape hides the palette. Reopening resets the query. Enter launches the workspace represented by the selected result. |
| W3 | On Windows, a workspace launches two controlled GUI programs and arranges their actual windows in the two halves of the work area. Opening it again reuses both windows. |
| W4 | The default TypeScript catalog builds through the CLI. Windows CI opens the stock Notepad and Explorer workspace and exercises the Paint workspace when Paint is installed. |
