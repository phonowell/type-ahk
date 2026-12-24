# type-ahk benchmarks

[中文](benchmarks.zh.md)

## Runtime pruning audit

Run `pnpm test` and then `node benchmark/tree-shaking.js > audit.json` from a checkout containing the [frozen reference](../specs/145-runtime-tree-shaking.md). The [entry report](benchmark-data/tree-shaking-z.json) records UTF-8 output bytes, runtime definitions, duplicates and unresolved references. Count probes separately. The [acceptance ledger](optimization-acceptance.zh.md) measures deployed bytes including dependencies and Windows execution time.

[Spec 149](../specs/149-automatic-intrinsic-demand.md) checks default activation of internationalization. Compare each entry with Y using `demandDelta`, `previousIntlBytes`, `graph.intlBytes` and `graph.startupBytes`. The last two metrics overlap.

Run `node benchmark/runtime-graph.js > graph.json` for the [symbol and component report](benchmark-data/runtime-graph-z.json). [Spec 146](../specs/146-runtime-dependency-graph.md) explains dependency paths and the extra comparison against R. Keep the original 142 entries separate from the new Windows fixture and probes.

Follow [spec 148](../specs/148-runtime-cycle-elimination.md) to audit assembly, four template combinations and emitted declarations. Run `node benchmark/runtime-cuts.js` to reproduce the [single-edge simulations](benchmark-data/runtime-cuts-z.json). These estimates exclude actual deployment measurements.

[Spec 147](../specs/147-intrinsic-protocols.md) adds a comparison with S. Each row reports S output as `baselineBytes` and bytes saved as `delta`. Compare the graph's `protocol` closure with `generic` and `privateStorage` for the same roots. Count the two extra Windows entries and 18 probes separately from the original 142 entries.

## Fixed optimization reference

[Spec 144](../specs/144-automatic-optimization.md) and the [acceptance ledger](optimization-acceptance.zh.md) track six compute timings, both workload totals, deployment size and application regressions. Windows CI builds the fixed reference and the candidate automatically. Compute comparisons include the parent as a separate incremental reference. The `optimization` report section compares each round with the fixed reference. The `-speedup` metrics use the parent. Only repeated measurements of the same candidate qualify for the overall target.

The [array-changing](../benchmark/fixtures/array-changing.ts) control updates the input each pass, mutates a sparse copy and checks a weighted sum. It measures changing data separately from repeated stable reductions and stays outside the six primary timings.

## Map lookup and array result writes

Each experiment uses its own baseline. Compare elapsed times within each run.

| Change | Paired median change on Windows | Cost per compute script |
| --- | --- | ---: |
| [PF39, 40 pairs](benchmark-data/windows-pf39-repeat.json) | Dense arrays −15.38%, mixed arrays −8.08%, dense Map +0.67% | +394 B |
| [PF38, 20 pairs](runtime-performance-research.zh.md#pf38-实验结果--集合属性读取与动态调用) | Dense Map −19.09%, mixed Map −18.39% | +149 B |

PF39 writes directly to fresh built-in map and filter results within dense storage bounds. Custom species retain observable property definitions. The dense Map slowdown appeared in both runs. Its cause remains unresolved.

## Intrinsic calls and primitive conversions

Resolved intrinsics call their implementations directly. Safe integers use exact decimal conversion, and writes can update existing numeric slots on plain arrays. On Windows Server 2022, dense and mixed Map medians fell 12.9% and the dense array median fell 4.9%. The mixed array p95 rose 4.36 ms. Compute deployment grew by 522–800 B. [Full results](benchmarks-runtime.zh.md#内建函数调用与原始值转换) · [Samples](benchmark-data/windows-intrinsic-and-primitive-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47608364945)

Ten executable scenarios ran at three input sizes. The 12,000-line Unicode log median fell from 366.62 to 342.72 ms and each EXE grew by 512 B. For 128 timer callbacks, the instrumented AHK script completed in 16.76 ms at p50, down from 18.77 ms. The corresponding uninstrumented EXE ended in 63.76 ms at p50, up from 62.42 ms. [Scenario samples](benchmark-data/windows-intrinsic-and-primitive-scenarios.json) · [Timer phase samples](benchmark-data/windows-intrinsic-and-primitive-timer.json) · [Scenario CI](https://github.com/phonowell/type-ahk/actions/runs/47608368472) · [Diagnostics CI](https://github.com/phonowell/type-ahk/actions/runs/47609014753)

## Numeric indices and collection intrinsics

Present numeric indices on ordinary arrays bypass property string conversion. Slice combines presence checks and reads, and collection intrinsics call their native methods with fixed arguments. On Windows Server 2022, median latency fell 26.1% for dense Map reads and writes, 61.5% for mixed keys, and 9.3% for the mixed array workload. Compute deployment increased by 1,978–2,247 B. The resident fixture recorded 0 ms of CPU time over each 3-second idle window. [Full results](benchmarks-runtime.zh.md#数字下标与集合内建方法) · [Samples](benchmark-data/windows-dispatch-and-index-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47548098392)

Ten scenarios ran at three input sizes each. At the largest sizes, Unicode log p50 fell from 534.66 to 347.30 ms and clipboard p50 fell from 75.61 to 67.76 ms. EXE sizes increased by 1.5–2 KiB. [Scenario samples](benchmark-data/windows-dispatch-and-index-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47548101762)

In a 28-sample rerun, large archive p50 increased 0.38 ms and p95 fell 56.75 ms. For the 128-callback timer scenario, end-to-end p50 and p95 rose 0.68 ms and 3.35 ms. Median dispatch time rose from 10.15 to 11.90 ms. [Rerun samples](benchmark-data/windows-dispatch-and-index-recheck.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47549559328)

## Array reads and collection method dispatch

The runtime combines presence checks and element reads in array callbacks and reductions. It reads collection methods through their live prototype and invokes receiver-aware functions without creating a temporary bound function. On a Windows 10 x64 system with AutoHotkey 2.0.33 and Node.js 26.7.0, the median fell 21.4% for dense arrays and 12.0% for mixed arrays. Map medians fell 43.1% and 26.1%. Each compute fixture added 1,348 deployment bytes. The dense array and Map medians remained 109.21 ms and 385.14 ms, compared with 5.03 ms and 8.82 ms for tuned handwritten AHK and 0.58 ms and 2.28 ms for Node.js. [Full results](benchmarks-runtime.zh.md#数组读取与集合方法分派) · [Windows samples](benchmark-data/windows-profiled-runtime-local.json)

Windows Server 2022 reproduced the gains with Node.js 22.23.5 as a comparison. The 12,000-line Unicode log scenario improved from 613.26 ms to 476.15 ms at p50. Across ten scenarios, executable size increased by 1–1.5 KiB. At the largest sizes, timer p50 rose 1.56 ms and directory scan p95 rose 6.31 ms. [Compute samples](benchmark-data/windows-profiled-runtime-compare.json) · [Scenario samples](benchmark-data/windows-profiled-runtime-scenarios.json) · [Windows acceptance](https://github.com/phonowell/type-ahk/actions/runs/47545655526)

## Native remainder and division sign

On Windows x64 the runtime uses native floating-point remainder when the divisor is nonzero. Division by zero reads a nonzero dividend’s sign with a floating-point comparison. The numeric benchmark changed generated script size by +163 B. The Unicode log executable changed by +512 B. [Full results](benchmarks-runtime.zh.md#原生数值取余与除法符号) · [Scenario samples](benchmark-data/windows-native-remainder-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47541556399) · [Compute samples](benchmark-data/windows-native-remainder-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47541556343) · [Numeric samples](benchmark-data/windows-native-remainder-values.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47541556060)

## Division and special numbers

The compiler emits native division for numeric operands with known nonzero literal divisors. The runtime reuses NaN, infinity and negative zero. The numeric benchmark changed generated script size by -59 B. The Unicode log executable changed by +0 B. [Full results](benchmarks-runtime.zh.md#除法与特殊数值) · [Scenario samples](benchmark-data/windows-compact-number-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47539243003) · [Compute samples](benchmark-data/windows-compact-number-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47539242717) · [Numeric samples](benchmark-data/windows-compact-number-values.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47539209566)

In a 24-sample comparison on the same Windows runner, the two candidates were within 0.25 ms at p50 for division. Reusing the floating-point values reduced the special-number p50 from 808.60 ms to 588.77 ms and had the lowest p95 of the type-ahk variants at 613.69 ms. [Same-runner results](benchmark-data/windows-numeric-runtime-same-runner.json)

## Collection runtime size and access

Map and Set share initialization. The runtime reads array pairs at their fixed positions and normalizes collection zeros in the common write path while preserving Map values. The constructor benchmark changed generated script size by -177 B. The Unicode log executable changed by -512 B. [Full results](benchmarks-runtime.zh.md#集合运行时的体积与读写) · [Scenario samples](benchmark-data/windows-compact-keyed-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47533233005) · [Compute samples](benchmark-data/windows-compact-keyed-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47533233225) · [Constructor samples](benchmark-data/windows-compact-keyed-construction.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47533161878)

## Counted loops and collection construction

A fixed numeric loop with a private, zero-based counter and a scalar body can use an AHK counted loop. The compute median fell from 70.51 ms to 57.57 ms. Tuned handwritten AHK took 31.03 ms and Node.js took 3.87 ms. The same-compiler collection benchmark measured 43.4% less time to construct Maps and 54.7% less time to construct Sets from arrays. Its executable size matched, and the generated script grew by 200 B. [Full results](benchmarks-runtime.zh.md#固定次数循环与集合构造) · [Compute samples](benchmark-data/windows-counted-loop-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47521069532) · [Constructor samples](benchmark-data/windows-keyed-array-constructor.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47521526356)

The combined run measured ten workloads at three scales and recorded process latency, deployment size, peak working set, idle private memory and CPU. [Scenario samples](benchmark-data/windows-counted-and-keyed-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47522040469)

## Native numeric operands and binary processing

Initialized local bindings that cannot be changed by a native numeric operand can skip a temporary. The Windows scenario suite covered ten workloads at three sizes. The 128 KiB binary stream p50 fell from 118.03 ms to 114.43 ms and its script shrank by 40 B. Handwritten AHK took 62.96 ms and Node.js took 70.05 ms. Executable sizes matched in all ten workloads. The DataView word swap and array merge candidates each added 512 B to their measured executables and were dropped. [Full results](benchmarks-runtime.zh.md#原生数值表达式与二进制处理) · [Scenario samples](benchmark-data/windows-native-operands-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47519170196) · [Compute samples](benchmark-data/windows-native-operands-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47519170543)

## Text runtime and scenario measurements

`lastIndexOf` uses Win32 ordinal search over the eligible UTF-16 prefix. Explicit lengths preserve embedded NULs and unpaired surrogates. Primitive strings bypass coercion. A literal split with a zero limit still coerces an object separator. The AHK v2.0.33 run alternated two implementations in the same process and verified each against Node.js. Each measurement batch contains 96 searches. The Map iterator experiment was reverted after its numeric-key median rose from 181.51 ms to 183.30 ms. [Full report](benchmarks-runtime.zh.md#文本运行时与全场景复测) · [Reverse search samples](benchmark-data/windows-ordinal-search.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47516425306)

The Windows suite covered ten workloads at three scales, with 12 timed samples per scale and variant. It changed only the text runtime within the same compiler snapshot. The 12,000-line Unicode log p50 fell from 286.53 ms to 273.36 ms. Handwritten AHK and Node.js took 65.52 ms and 81.07 ms. All ten executable sizes stayed the same, while private memory and tail latency varied by workload. The independent compute run kept 16 timed samples per variant and workload, and its six compute medians moved by less than 1%. [Scenario samples](benchmark-data/windows-text-throughput-scenarios.json) · [Compute samples](benchmark-data/windows-text-throughput-compare.json)

## Native numeric updates and string sorting

The Windows scenario run alternated the default compilers at `350a19d` and `20d677c` across ten workloads at three sizes. At 128 KiB, the binary stream took 266.22 → 102.85 ms at p50. Directory scanning at 1,024 files took 57.10 → 49.72 ms. The compiler carries Float facts into try blocks and recognizes numeric results of direct native calls. Default sorting uses the existing UTF-16 comparison directly for primitive strings. [Full results](benchmarks-runtime.zh.md#原生数值更新与字符串排序复测) · [Scenario samples](benchmark-data/windows-native-number-sort-scenarios.json) · [Compute samples](benchmark-data/windows-native-number-sort-compare.json)

## Map and array sorting performance

Windows x64 alternated default builds from `0e8d03c` and `abb5781`, with two warmups and 16 measured samples per input. Numeric Map p50 was 104.32 → 103.16 ms. Mixed-key Map p50 was 69.12 → 67.84 ms. Map writes reuse the lookup reference, and string keys use a one-character prefix. Copying sorts reuse the sorted work array. The trial with native enumeration for array callbacks was withdrawn after two array workloads slowed down. [Full comparison](benchmarks-runtime.zh.md#map-与数组排序优化) · [Compute samples](benchmark-data/windows-map-sort-compare.json) · [Scenario samples](benchmark-data/windows-map-sort-scenarios.json)

## Operand evaluation in binary expressions

Windows x64 alternated default builds from `8d6fa77` and `0e8d03c`, with two warmups and 16 measured samples per input. The mixed numeric traversal took 20.63 → 18.95 ms at p50. Tuned handwritten AHK took 12.39 ms and Node.js took 3.61 ms. An initialized lexical binding no longer needs a temporary when the right operand reads variables and literals and performs only native arithmetic. Calls, property access and writes still require reading the left operand first. The Windows scenario suite also measured end-to-end latency, EXE size, peak working set and post-task private memory. [Full comparison](benchmarks-runtime.zh.md#二元表达式的求值顺序优化) · [Compute samples](benchmark-data/windows-operand-snapshots-compare.json) · [Scenario samples](benchmark-data/windows-operand-snapshots-scenarios.json)

## Floating-point compound assignment in loops

Windows x64 alternated default builds from `a813651` and `8d6fa77`, with two warmups and 16 measured samples per input. The mixed numeric traversal took 141.94 → 20.68 ms at p50. Tuned handwritten AHK took 12.40 ms and Node.js took 3.48 ms. Float facts that hold at both loop entry and the back edge allow direct compound assignments. Typed arithmetic with a proven Float operand can establish the result representation, independent of the array element type annotation. The Windows scenario suite also measured end-to-end latency, EXE size, peak working set and post-task private memory. [Full comparison](benchmarks-runtime.zh.md#循环的浮点复合赋值复测) · [Compute samples](benchmark-data/windows-float-enumeration-compare.json) · [Scenario samples](benchmark-data/windows-float-enumeration-scenarios.json)

## Native array enumeration

Windows x64 alternated default builds from `9f32183` and `a813651`, with two warmups and 16 measured samples per input. The mixed numeric traversal took 175.37 → 115.95 ms at p50. Tuned handwritten AHK took 12.35 ms and Node.js took 3.67 ms. Synchronous array iteration uses the native enumerator with JavaScript undefined for holes. The Windows scenario suite also measured end-to-end latency, EXE size, peak working set and post-task private memory. [Full comparison](benchmarks-runtime.zh.md#原生数组枚举复测) · [Compute samples](benchmark-data/windows-native-enumeration-compare.json) · [Scenario samples](benchmark-data/windows-native-enumeration-scenarios.json)

## Array callback and reduction performance

The Windows x64 benchmark alternated default builds from `a624f66` and `9f32183`, with two warmups and 12 measured samples per input. The fixed array pipeline took 136.54 → 129.78 ms at p50. Tuned handwritten AHK took 8.28 ms and Node.js took 1.54 ms. The sparse array workload with a mutating callback took 23.92 → 24.02 ms. The compiler omits source metadata for inline arrows consumed by supported array methods. An eligible callback can receive the element alone. When both callback forms are needed for a method, they share the general traversal. Reductions select their initial accumulator and traversal direction before calling the reducer. [Comparison samples](benchmark-data/windows-array-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47498105675)

The fixed and mixed compute script deployments were 45,867 → 45,832 B and 49,642 → 49,589 B. The four scenario scripts were byte-identical in a local comparison. The Windows tables cover end-to-end latency, EXE size, peak working set, and post-task private memory. A trial with adjacent Map and Set entry slots was reverted after two runs recorded a 512 B increase in the Unicode log EXE. [Full comparison](benchmarks-runtime.zh.md#数组回调和归约优化复测) · [Scenario samples](benchmark-data/windows-array-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47498111511)

## Numeric update performance

On one Windows x64 runner, the default generated AHK script completed the fixed numeric loop in **88.71 ms** at p50, down from **578.77 ms** for `71dee1f`, a **6.52×** speedup. Handwritten AHK and Node.js took 39.87 and 3.45 ms. The compiler uses native compound assignments when control-flow analysis proves Float operands. Each iteration preserves its source order and intermediate rounding. The fixed and mixed compute deployments shrank from 46,400 to 45,867 B and from 50,259 to 49,642 B. [Full comparison](benchmarks.zh.md#数值更新优化复测) · [Raw samples](benchmark-data/windows-numeric-flow-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47324147537)

End-to-end p50 varied by at most 1.5% across the four largest scenario inputs, with the same EXE sizes in each pair. The observed timer p95 rose from 45.77 to 59.10 ms. Peak working set in one archival and one clipboard observation rose by 12 KiB each. [Scenario samples](benchmark-data/windows-numeric-flow-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47324153110)

## Text runtime performance

On one Windows x64 runner, the default type-ahk EXE processed 12,000 Unicode log lines in **287.11 ms** at p50, down from **2,547.94 ms** on `745a6aa`. Handwritten AHK and Node.js took 63.81 and 79.91 ms. The benchmarks kept 12 samples per input after two warmups. The log EXE size changed by -6,144 B. Its post-task private memory changed by -632 KiB, and its peak working set changed by -636 KiB in a separate process sample. [Full tables](benchmarks.zh.md#文本运行时优化复测) · [Raw samples](benchmark-data/windows-text-runtime-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47320080000)

Literal splitting and replacement reuse input checks. Native ASCII casing uses the invariant Windows locale, and whitespace trimming uses the ECMAScript character set. The compiler emits string operation helpers by usage. A separate runner measured workspace configuration and the fixed numeric, array, and Map programs against the same compiler baseline. [Compute and configuration samples](benchmark-data/windows-text-runtime-compare.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47320079595)

## Default EXE runtime optimization

On one Windows Server 2022 x64 runner, the default workspace configuration EXE processed 2,048 records in **327.75 ms** at p50, down from **1,953.94 ms** on baseline `2fd237f`. The p95 fell from 2,733.73 to 348.14 ms. For 64 records, the p50 fell from 59.11 to 50.22 ms. The benchmark rotated builds and kept 12 samples after two warmups. Each run checked the complete rewritten file and stdout. [Source program](../examples/workspace/config/main.ts) · [Raw samples](benchmark-data/windows-default-runtime.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47310143360)

The EXE measured 1,172,480 B in both builds. The standalone AHK script grew by 507 B. Five AHK process samples per build put the p50 peak working set 72 KiB higher and the p50 post-task private memory 784 KiB lower. The median idle CPU time was 0 ms in each five-second observation window.

An instrumented run measured read and parse at 72.42 ms p50, down from 1,176.36 ms. Filtering and stable sorting fell from 292.72 to 102.21 ms. The parser shares its input across recursive calls and scans only the current token. Own data reads can use the native backing map. String comparisons use the Windows UTF-16 ordinal comparator. [Full measurements](benchmarks.zh.md) · [Win32 comparison algorithm](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-ucoderef/ba172a49-1971-4448-855e-448f8804127e)

The fixed numeric loop, array pipeline, and numeric Map benchmark measured 559.04, 126.08, and 192.44 ms at p50. Node.js took 3.90, 1.63, and 3.83 ms, while the fastest handwritten AHK variants took 34.61, 7.58, and 14.02 ms. These three type-ahk workloads stayed within 0.5% of baseline. [Raw samples](benchmark-data/windows-default-runtime.json)

## End-to-end performance of the default artifact

On the same Windows runner, the default workspace configuration EXE went from 1,655.81 ms to 1,259.51 ms at p50 for 2,048 records. The measurement includes process startup, loading, parsing, validation, filtering, sorting, writing, and exit. Both versions produced the expected file and stdout. The EXE grew by 512 B. Separate process snapshots showed lower private memory after the task and a 128 KiB increase in peak working set. [Full results](benchmarks.zh.md) · [Raw samples](benchmark-data/windows-program-performance.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47303505684)

## Native numeric profile on Windows x64

Eligible closed numeric functions automatically execute as SSE2 while the artifact also carries the AutoHotkey fallback. On one Windows runner, four steady-state cases ran **389–637× faster** than the fallback in the same artifact. The cases used runtime input and covered scalar loops, branching, nested loops, and a bounded byte-view scan. The test deployment grew from 50,736 B to 56,734 B. [Full results](benchmarks.zh.md) · [Raw samples](benchmark-data/windows-native-numbers.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47299700279)

## General runtime comparison

Current builds execute numeric loops one iteration at a time. The current compiler and its baseline both omit the arithmetic-series rewrite. On one Windows runner, the fixed numeric, array, and Map workloads measured 426.82 ms, 99.86 ms, and 151.99 ms at p50, respectively. The best handwritten AHK results were 28.45 ms, 5.49 ms, and 10.55 ms. The fixed and mixed script payloads fell from 53,886 B to 46,297 B and from 56,638 B to 50,156 B. The mixed workload uses runtime inputs, sparse array mutation, and shared maps with mixed key types. [Complete results](benchmarks.zh.md) · [Raw samples](benchmark-data/windows-general-runtime.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47295267920)

## Historical runtime optimization

A same-run Windows comparison measured the exact integer reduction at 0.0213 ms at p50, down from 3,049.05 ms and ahead of the 28.10 ms handwritten loop. That snapshot used a guarded exact sum. Current builds execute each iteration in source order. Arrays and Map improved to 99.01 ms and 151.79 ms at p50, compared with 10.67 ms and 10.56 ms for handwritten AHK. The compute script and helper decreased by 186 B. The minimal resident script had the same size, with median startup of 19.21 ms, down from 19.58 ms. [Raw Windows data](benchmark-data/windows-runtime-performance.json) · [Full results](benchmarks.zh.md) · [Windows verification](https://github.com/phonowell/type-ahk/actions/runs/47289609794)

## Node.js, handwritten AHK v2, and type-ahk

The three runtimes shared one Windows Server 2022 x64 runner and rotated execution order. Each kept 20 timing samples after two warmups. Node.js executed ES2022 emitted from the same TypeScript compute fixture. All three checked the same inputs and results. [Raw comparison data](benchmark-data/windows-runtime-comparison.json) · [Windows CI run](https://github.com/phonowell/type-ahk/actions/runs/47285339378)

| Metric | Node.js 22.23.5 | Handwritten AHK 2.0.33 | type-ahk |
| --- | ---: | ---: | ---: |
| Numeric loop p50 | 3.10 ms | 28.43 ms | 3,048.48 ms |
| Array operations p50 | 1.23 ms | 10.56 ms | 188.50 ms |
| Map operations p50 | 2.81 ms | 10.61 ms | 562.62 ms |
| Minimal resident startup p50 | 48.29 ms | 18.31 ms | 18.84 ms |
| Idle private memory | 15.55 MiB | 2.24 MiB | 2.23 MiB |
| Minimal resident deployment with interpreter | 83.04 MiB | 1.05 MiB | 1.05 MiB |

The resident fixture signals readiness and stays idle without a GUI. Windows measured one 60-second idle window per runtime. Deployment bytes include the scripts, local helpers, and the measured interpreter binary. Set `AHK_EXE` and run `pnpm benchmark --compare` to reproduce. [Full results and methodology in Chinese](benchmarks.zh.md)

## First measurements

On an Apple M4 with 16 GiB RAM and Node.js 26.8.1, fresh CLI builds had median wall times of 275–305 ms and median peak RSS of 189–202 MiB across the four workloads. The counter and workspace launcher emitted 1,355 B and 65,729 B of AutoHotkey, respectively. The offline Playground was 9,443,833 B. In headless Chromium 158, a workspace edit reached fresh output in 301 ms at p50 and 312 ms at p95, including the 250 ms debounce. [macOS samples](benchmark-data/macos-arm64.json)

On the Windows Server 2022 runner, the workspace launcher shipped as a 65,761 B script or a 1,153,024 B EXE. The EXE reached ready in 46.2 ms at p50 and 46.6 ms at p95, with 3.86 MiB of private memory at idle. The controlled launcher reached its search box in 15.9 ms at p50 and arranged two existing windows in 124.1 ms at p50. Each resident process recorded 0 ms of CPU time during its single 60-second idle window. Across the three fixed compute workloads, generated AHK took 18.5–125.8× the handwritten AHK median. [Windows samples](benchmark-data/windows-x64.json) · [Windows CI run](https://github.com/phonowell/type-ahk/actions/runs/47283140064)

## Expanding workload coverage

AutoHotkeyUX ships Window Spy, Launcher, and Dash with AutoHotkey v2. Their workflows provide inputs for desktop benchmarks. The repository's own `identify-tests.ahk` covers script identification. The public AutoHotkey repositories reviewed did not expose a unified performance suite for language and desktop workloads. [Official repositories](https://github.com/AutoHotkey) · [AutoHotkeyUX](https://github.com/AutoHotkey/AutoHotkeyUX) · [Script identification tests](https://github.com/AutoHotkey/AutoHotkeyUX/blob/main/tools/identify-tests.ahk)

Node.js Core Benchmarks provides upstream cases for filesystem operations, streams, subprocesses, timers, and networking. JetStream 3 lists 77 default workloads, including candidates for regular expression, typed-array, and async-iteration performance. Test262 supplies ECMAScript conformance cases. The Chinese workload plan records the proposed desktop and shared-host coverage and the measurements for those cases. [Node.js Core Benchmarks](https://github.com/nodejs/node/blob/main/benchmark/README.md) · [JetStream workloads](https://browserbench.org/JetStream3.0/in-depth.html) · [Test262](https://github.com/tc39/test262) · [Workload plan](benchmarks.zh.md#上游用例来源)

Are We Fast Yet provides a cross-language starting point. DeltaBlue, Richards, Havlak, Storage, and NBody exercise method calls, task dispatch, graph traversal, allocation, and floating-point arithmetic. Keep the original algorithms and result checks when porting to type-ahk and handwritten AHK. Selected JetStream 3 workloads can add coverage for Unicode regular expressions, promises, and async iteration. The repository's Test262 runner verifies language semantics. [Are We Fast Yet](https://github.com/smarr/are-we-fast-yet#current-status) · [JetStream 3](https://browserbench.org/JetStream3.0/in-depth.html) · [Test262 integration](runtime-coverage.md)

The `--scenarios` suite runs ten workloads at three input sizes. It checks file archival, Unicode log aggregation, clipboard formatting, timer bursts, directory scanning, subprocesses, binary file streaming, loopback HTTP, window activation, and GUI events. Every run verifies the output. The desktop cases require an interactive Windows desktop. [Workload matrix](benchmarks.zh.md#用例集扩展)

### Expanded Windows scenario measurements

The suite covers ten scenarios at three sizes each. Six additions exercise recursive directory scanning, child process output and exit codes, block-based binary reads, loopback HTTP, foreground window activation, and native GUI click events. The Windows run completed 2 warmups and 12 samples per input and checked an independent input seed. The report contains full-process latency, desktop operation latency, deployment bytes and process resources. [Full results](benchmarks.zh.md#十类-windows-场景实测) · [Raw samples](benchmark-data/windows-expanded-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47510949650)

### First Windows scenario measurements

At the largest tested inputs, the default type-ahk EXE processed 384 files in 305.60 ms, aggregated 12,000 Unicode log lines in 2,657.58 ms, formatted 512 clipboard rows in 54.18 ms, and completed 128 timer callbacks in 44.34 ms at p50 from process launch to exit. Handwritten AHK took 277.20, 64.10, 30.96, and 44.09 ms. Node.js took 327.06, 78.53, and 79.47 ms for the three workloads with Node.js implementations. The log workload took 41.5× the handwritten AHK time. The data includes file sizes, working set, idle private memory, idle CPU, and an earlier type-ahk baseline. [Full tables](benchmarks.zh.md#四类真实场景的-windows-基线) · [Raw samples](benchmark-data/windows-real-scenarios.json) · [Windows CI](https://github.com/phonowell/type-ahk/actions/runs/47316083939)

## Optimization techniques from other runtimes

- **V8 arrays.** V8 selects an access path based on element representation. Its fast `reduce` loop rechecks the array after callbacks and resumes the generic loop from the current index and accumulator when needed. For type-ahk, this points to cheaper indexed reads that preserve holes, explicit `undefined`, callback order, and changes made through aliases. [Element representations](https://v8.dev/blog/elements-kinds) · [V8 reduce implementation](https://github.com/v8/v8/blob/main/src/builtins/array-reduce.tq)
- **CPython and Luau.** CPython specializes frequently executed operations with inline caches and falls back on mismatches. Luau skips parts of the generic call path for recognized builtins and supported argument types. Type-ahk can use data-flow proofs or inexpensive runtime checks to remove repeated lookups, conversions, and calls. [PEP 659](https://peps.python.org/pep-0659/) · [Luau fastcall](https://luau.org/performance/#specialized-builtin-function-calls)
- **Ordered hash tables in V8.** V8 uses hash buckets for lookup and stores entries in insertion order, preserving active iterators across rehashing. For type-ahk, measure key normalization, lookup, and entry allocation individually before changing the layout. Keep `SameValueZero`, insertion order, and mutation during iteration covered. [V8 ordered hash table layout](https://chromium.googlesource.com/v8/v8/+/refs/heads/main/src/objects/ordered-hash-table.h)
- **LLVM loop optimization.** LLVM can check for buffer overlap once at loop entry and select a scalar fallback when necessary. Floating-point reductions also have to account for operation order. For the existing Windows x64 backend, measure whole functions or loops with setup, argument conversion, and any copying included. [LLVM loop vectorization](https://llvm.org/docs/Vectorizers.html#runtime-checks-of-pointers)

In the Windows default-build comparison, the array pipeline and Map workload took 15.0× and 11.2× the tuned handwritten AHK medians. In a separate profile, supported steady-state native functions ran 389–637× faster than the AHK fallback in the same generated script. Those ratios apply to the measured numeric functions. A region accelerated by 500× would have to account for about 99.2% of the original latency to yield a 100× end-to-end speedup. [Default-build samples](benchmark-data/windows-native-remainder-compare.json) · [Native numeric samples](benchmark-data/windows-native-numbers.json)

Start by sampling CPU stacks and waits on Windows for arrays, Map, and a representative compute-heavy application. If interpreter frames obscure script helpers, use a separate diagnostic build to time each stage and measure how often specialized paths run. Use the existing Windows comparison and scenario suites across small, mixed, and large inputs. Include p50, p95, cold start, deployment size, and process resources in the report. [WPR and WPA analysis](https://learn.microsoft.com/en-us/troubleshoot/windows-server/support-tools/support-tools-xperf-wpa-wpr)

## Reproduce

Run `pnpm benchmark` for CLI CPU time, wall time and peak RSS, script sizes, and offline Playground size. Add `--browser` to measure when fresh output and diagnostics appear in Chromium. The browser suite requires agent-browser with a Chromium installation.

On a Windows x64 interactive desktop, set `AHK_EXE` and run `pnpm benchmark --windows`. Set `AHK2EXE` to include EXE measurements and `TYPE_AHK_JS_DLL` to include QuickJS deployment and runtime samples. The GitHub Actions **CI** workflow can run the same suite with its `benchmark` dispatch input. Its `type-ahk-benchmark-windows-x64` artifact holds the raw JSON. [CI workflow](../.github/workflows/ci.yml)

The default report is `dist/benchmark.json`. It includes the revision, environment and measurements. Use `--output` to change the location. Defaults are 20 measured samples, two warmups and a 60-second idle observation window. The Chinese report includes the complete workload definitions and measurement boundaries. [Specification](../specs/094-benchmarks.md)

Run `pnpm benchmark --scenarios --samples 12 --idle-seconds 5` or dispatch CI with `benchmark_scenarios`. Set `TYPE_AHK_BASELINE_CLI` to an earlier built compiler to include it in the same run. Node.js participates in seven workloads. The Windows clipboard, window activation and GUI events use handwritten AHK and type-ahk.
