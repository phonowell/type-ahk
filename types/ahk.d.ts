/** Append text to a file. Use "*" for standard output. */
export function FileAppend(text: string, filename: string, encoding?: string): void

/** Register a callback or control an existing hotkey. */
export function Hotkey(key: string, action: ((key: string) => void) | 'On' | 'Off'): void

/** Schedule a callback. A negative period runs it once. A zero period cancels it.
 * @ahkInteger period
 */
export function SetTimer(callback: () => void, period: number): void

/** Exit the script with an optional process exit code.
 * @ahkInteger code
 */
export function ExitApp(code?: number): void

/** Display a message box. */
export function MsgBox(text: string, title?: string): void

/** @ahkInteger milliseconds */
export function Sleep(milliseconds: number): void
export function HotIf(): void
export function HotIfWinActive(selector: string): void
export function Send(keys: string): void
export function Run(command: string, workingDirectory?: string, options?: string): void
/** Wait for the launched program and return its signed exit code. */
export function RunWait(command: string, workingDirectory?: string, options?: string): number
export function FileRead(filename: string, options: 'RAW'): Buffer
export function FileRead(filename: string, options?: string): string
export function FileMove(source: string, destination: string, overwrite?: boolean): void
export function FileDelete(pattern: string): void
export function FileExist(pattern: string): string
/** @ahkInteger start occurrence */
export function InStr(text: string, search: string, caseSense?: boolean | 'On' | 'Off' | 'Locale',
  start?: number, occurrence?: number): number
export function StrLen(text: string): number

export type WindowSelector = string | number

/** @ahkInteger control window */
export function ControlClick(control: string | number | GuiControl, window?: WindowSelector): void
/** @ahkInteger selector */
export function WinExist(selector?: WindowSelector, text?: string): number
/** @ahkInteger selector */
export function WinWait(selector?: WindowSelector, text?: string, timeout?: number): number
/** @ahkInteger selector */
export function WinActivate(selector?: WindowSelector, text?: string): void
/** @ahkInteger selector */
export function WinGetTitle(selector?: WindowSelector, text?: string): string
/** @ahkInteger selector */
export function WinGetMinMax(selector?: WindowSelector, text?: string): number
/** @ahkInteger selector */
export function WinRestore(selector?: WindowSelector, text?: string): void
/** @ahkInteger x y width height selector */
export function WinMove(x: number, y: number, width: number, height: number, selector?: WindowSelector): void

export class Gui {
  constructor(options?: string, title?: string)
  readonly Hwnd: number
  Title: string
  AddText(options?: string, text?: string): GuiControl
  AddEdit(options?: string, text?: string): GuiControl
  AddButton(options?: string, text?: string): GuiControl
  AddListBox(options?: string, items?: string[]): GuiListBox
  Show(options?: string): void
  Hide(): void
  Destroy(): void
  SetFont(options?: string, name?: string): void
  /** @ahkOut x y width height */
  GetPos(x?: NumberOutput, y?: NumberOutput, width?: NumberOutput, height?: NumberOutput): void
  /** @ahkInteger mode
   * @ahkCallback handler
   */
  OnEvent(event: 'Close' | 'Escape', handler: (window: Gui) => boolean | void, mode?: -1 | 0 | 1): void
}

export interface GuiControl {
  readonly Hwnd: number
  Text: string
  Value: string
  Enabled: boolean
  Focus(): void
  /** @ahkInteger mode
   * @ahkCallback handler
   */
  OnEvent(event: 'Click' | 'Change', handler: (control: GuiControl) => void, mode?: -1 | 0 | 1): void
}

export interface GuiListBox {
  readonly Hwnd: number
  Text: string
  Value: number
  Add(items: string[]): void
  /** @ahkInteger index */
  Delete(index?: number): void
  /** @ahkInteger item */
  Choose(item: string | number): void
  /** @ahkInteger mode
   * @ahkCallback handler
   */
  OnEvent(event: 'Change' | 'DoubleClick', handler: (control: GuiListBox, info: number) => void, mode?: -1 | 0 | 1): void
}

export interface TrayMenu {
  Default: string
  Delete(item?: string): void
  /** @ahkCallback handler */
  Add(item: string, handler: () => void): void
}

declare const outputSlot: unique symbol

export interface NumberOutput {
  readonly [outputSlot]: true
  readonly value: number | undefined
}

/** @ahkName ts_runtime_nativeNumberOutput
 * @ahkRuntime nativeNumberOutput
 */
export function outNumber(): NumberOutput

/** @ahkInteger monitor
 * @ahkOut left top right bottom
 */
export function MonitorGet(monitor?: number, left?: NumberOutput, top?: NumberOutput,
  right?: NumberOutput, bottom?: NumberOutput): number

/** @ahkInteger monitor
 * @ahkOut left top right bottom
 */
export function MonitorGetWorkArea(monitor?: number, left?: NumberOutput, top?: NumberOutput,
  right?: NumberOutput, bottom?: NumberOutput): number

export function MonitorGetCount(): number
export function MonitorGetPrimary(): number

declare const nativePointer: unique symbol

export interface NativePointer {
  readonly [nativePointer]: true
}

export class Buffer {
  /** @ahkInteger size */
  constructor(size: number)
  readonly Size: number
  readonly Ptr: NativePointer
}

export type NativeNumericType = 'Char' | 'UChar' | 'Short' | 'UShort' | 'Int' | 'UInt' | 'Float' | 'Double'
export type DllArgument = readonly [type: NativeNumericType, value: number]
  | readonly [type: 'Ptr', value: NativePointer | Buffer | 0]
  | readonly [type: 'Str' | 'WStr' | 'AStr', value: string]

/** @ahkName ts_runtime_nativeDllCall
 * @ahkRuntime nativeDllCall
 */
export function DllCall(target: string | NativePointer, returnType: NativeNumericType, ...args: DllArgument[]): number
export function DllCall(target: string | NativePointer, returnType: 'Ptr', ...args: DllArgument[]): NativePointer

/** @ahkInteger offset */
export function NumGet(buffer: Buffer, offset: number, type: NativeNumericType): number
export function NumGet(buffer: Buffer, offset: number, type: 'Ptr'): NativePointer

export function ProcessExist(): number

export const A_ComSpec: string
export const A_TrayMenu: TrayMenu
export const A_ScriptDir: string
export const A_ScreenWidth: number
export const A_ScreenHeight: number
export const A_TickCount: number

/** @ahkName ts_runtime_setIconTip
 * @ahkRuntime setIconTip
 */
export function setIconTip(text: string): void

export type WebViewValue = string | number | boolean | null | undefined
  | WebViewValue[] | { [key: string]: WebViewValue }

export interface WebViewWindow {
  readonly Hwnd: number
  show(): void
  hide(): void
  close(): void
  minimize(): void
  maximize(): void
  restore(): void
  setSize(width: number, height: number): void
  call(method: string, ...args: WebViewValue[]): Promise<WebViewValue>
}

export interface WebViewOptions {
  title?: string
  width?: number
  height?: number
  hidden?: boolean
  hideOnClose?: boolean
  actions?: Record<string, (...args: never[]) => WebViewValue | void | Promise<WebViewValue | void>>
}

/** @ahkName ts_runtime_openWebView
 * @ahkRuntime webView
 */
export function openWebView(page: string, options?: WebViewOptions): Promise<WebViewWindow>
