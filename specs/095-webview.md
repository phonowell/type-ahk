# 095 · WebView2 windows

`openWebView('./ui/index.html')` from `type-ahk/ahk` opens a Windows x64 window with its own WebView2 control. The literal entry path resolves relative to the calling TypeScript file. The disk compiler embeds the entry's static directory and the Microsoft x64 loader only when a call uses them. Generated AHK and EXE files can move independently of the project. The target uses the installed Microsoft Edge WebView2 Runtime.

Use the CLI or disk compiler API to build a WebView2 project. The entry page must be a regular file with a non-hidden name. The compiler walks its directory, skipping dot-prefixed entries and `node_modules`. It reserves the name `type-ahk-webview.js` for the browser client.

The returned promise resolves to a window after the first successful navigation. The window uses the native title bar and supports `show()`, `hide()`, `close()`, `minimize()`, `maximize()`, `restore()` and `setSize(width, height)` for the content area. A hidden window keeps its current page and state. Closing releases the control. With `hideOnClose` set, the title-bar close button hides the window. Calling `close()` still releases it.

Optional named host `actions` and page functions exchange asynchronous requests through WebView2 messages. Page code imports `callHost()` and `expose()` from the bundled `type-ahk-webview.js` client. The host calls exposed page functions with `view.call()`. Arguments and results are copied and support strings, finite numbers, booleans, `null`, `undefined`, dense arrays and plain objects. Calls that fail or time out reject their promises. The host validates the page origin and only dispatches registered actions. The local origin serves packaged resources and carries no native host objects.

| ID | Expected behavior |
| --- | --- |
| WV1 | A literal page call embeds files and reports an invalid or missing entry at the argument's source span. A build without a WebView2 call emits no resources. |
| WV2 | On Windows, the script displays a local page and CSS, calls across both sides of the bridge, exercises window operations and runs as an EXE moved to an empty directory. |
| WV3 | A workspace launcher opens the WebView2 palette and applies its selection through the existing automation code. |
