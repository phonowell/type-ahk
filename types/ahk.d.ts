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

export function Sleep(milliseconds: number): void
export function Send(keys: string): void
export function Run(command: string, workingDirectory?: string, options?: string): void
export function FileRead(filename: string, options?: string): string
export function InStr(text: string, search: string, caseSense?: boolean | 'On' | 'Off' | 'Locale',
  start?: number, occurrence?: number): number
export function StrLen(text: string): number

export type WindowSelector = string | number

export function WinExist(selector?: WindowSelector, text?: string): number
export function WinWait(selector?: WindowSelector, text?: string, timeout?: number): number
export function WinActivate(selector?: WindowSelector, text?: string): void
export function WinGetTitle(selector?: WindowSelector, text?: string): string
export function WinGetMinMax(selector?: WindowSelector, text?: string): number
export function WinRestore(selector?: WindowSelector, text?: string): void
export function WinMove(x: number, y: number, width: number, height: number, selector?: WindowSelector): void

export const A_ScriptDir: string
export const A_ScreenWidth: number
export const A_ScreenHeight: number
export const A_TickCount: number
