/** Append text to a file. Use "*" for standard output. */
export function FileAppend(text: string, filename: string, encoding?: string): void

/** Register a callback or control an existing hotkey. */
export function Hotkey(key: string, action: ((key: string) => void) | 'On' | 'Off'): void

/** Schedule a callback. A negative period runs it once. A zero period cancels it. */
export function SetTimer(callback: () => void, period: number): void

/** Exit the script with an optional process exit code. */
export function ExitApp(code?: number): void

/** Display a message box. */
export function MsgBox(text: string): void
