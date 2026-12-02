export declare function PaletteInit(search: (query: string) => void, launch: (id: string, monitor: number) => void,
  chooseMonitor: () => number): void
export declare function PaletteShow(): void
export declare function PaletteAddResult(id: string, label: string): void
export declare function PaletteMatches(text: string, query: string): boolean
export declare function PaletteReportError(message: string): void
