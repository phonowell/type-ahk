import type { Buffer } from 'type-ahk/ahk'

export declare function ScenarioListFiles(path: string): string[]
export declare function ScenarioOpenBinary(path: string): void
/** @ahkInteger size */
export declare function ScenarioReadBinary(size: number): Buffer
export declare function ScenarioCloseBinary(): void
export declare function ScenarioHttpGet(url: string): string
export declare function ScenarioSetupWindows(): void
export declare function ScenarioWaitActive(hwnd: number): void
export declare function ScenarioPostClick(hwnd: number): void
