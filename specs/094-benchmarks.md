# 094 · Benchmarks

`pnpm benchmark` builds the offline playground, then measures the release CLI on the counter, workspace launcher, a deterministic 100-module project with a source-package dependency, and a local JavaScript import. Each build runs in a fresh process. Fixture generation and warmups occur before measurement. Exact sizes cover the emitted scripts, debug scripts and offline HTML.

`pnpm benchmark --windows` additionally measures deployment footprints, process startup, idle resources, workspace interactions, sustained processing, and the QuickJS bridge when its DLL is available. All runtime samples must come from AutoHotkey v2 on Windows. Workspace interaction uses the acceptance catalog and two controlled windows. The experiment also records size and startup for the stock workspace launcher. Handwritten AHK v2 fixtures provide equivalent counter and computation baselines. The Windows CI dispatch publishes the raw report.

`pnpm benchmark --browser` optionally measures edits and diagnostic updates in the real offline playground through an isolated agent-browser session.

| ID | Expected behavior |
| --- | --- |
| BM1 | Fresh CLI builds produce verified files. The report records byte counts and raw successful samples for elapsed time, CPU time and available peak memory metrics. |
| BM2 | The recorder requires explicit Windows and browser options. Requested suites fail on bad output or timeout. Missing optional Windows packager or bridge inputs are recorded with their reason. |
| BM3 | Windows measures responsiveness after checking native outcomes, validates computation checksums, and captures idle CPU time, private bytes and peak working set for resident scripts. |
| BM4 | JSON specifies the runtime environment, revision, options, sample units and p50/p95. Repeated successful samples exclude warmup runs. Documents link the data, methodology and observed conclusions. |

`pnpm benchmark --compare` runs the three-way comparison on Windows. It rotates execution order among Node.js, generated AHK and handwritten AHK. The runtimes execute the same computation with the same inputs and checksums. A separate resident fixture signals readiness and remains idle in each runtime. Its deployment footprint includes all required local script files and, in a second measurement, the standalone interpreter binary. The resident fixture uses no UI.

When comparing correct implementations with similar deployment sizes, prefer the one with a repeatable runtime performance advantage. Report artifact size alongside p50 and p95 so the tradeoff is visible.

| ID | Expected behavior |
| --- | --- |
| BM5 | Node.js executes JavaScript emitted from the same compute fixture as type-ahk, with only the timing and validation bindings swapped. All three implementations check the same results. |
| BM6 | The three resident processes signal readiness and stay live throughout the resource sample. The report records startup, idle CPU and memory, peak working set and deployment bytes for all three. |

`pnpm benchmark --scenarios` runs ten Windows workloads at three sizes each. Every matched implementation receives the same generated input in rotated order. A distinct validation seed runs outside the timed samples. The clipboard case uses synthetic text on the Windows clipboard and checks the transformed text after reading it back.

| ID | Expected behavior |
| --- | --- |
| BM7 | The scenario suite verifies each moved file and its bytes, Unicode log summaries, clipboard transformations, and exactly one delivery per scheduled timer. A failed operation or mismatched result fails the suite. |
| BM8 | The report records script and default EXE deployment bytes, launch-to-exit latency, timer dispatch latency, peak working set, post-task private memory, and idle CPU. Node.js and handwritten AHK receive the same input wherever they provide the measured host operation. |
| BM9 | Directory, subprocess, binary-file and loopback HTTP workloads run in all three runtimes. They verify relative file names and sizes, captured child output and exit status, byte counts and checksums, and HTTP status and response text. |
| BM10 | Window selection and GUI event workloads run on the Windows test desktop in handwritten AHK and generated artifacts. They address only fixture windows, verify the foreground window or the resulting control text, and report operation latency as well as whole-process latency. |
| BM11 | Adapted workloads record the upstream source version. Temporary files and loopback servers are owned by the suite and cleaned up on failure. Deployment bytes count the scripts and support files that each implementation uses. |
| BM12 | Compare Map insertion, overwrite, successful lookup, unsuccessful lookup and deletion separately with permuted integer, fractional and string keys. All variants verify contents and counts outside timed sections. An odd-sized validation round must pass without contributing samples. Preserve existing aggregate workloads. |

In --compare, CI automatically builds the parent revision for paired samples.
Rotate the default builds on the same runner, checking every checksum and
recording deployment bytes, individual samples and paired speed ratios after warmup.

BM13. Extend the Map phases with one rolling working set. Time eviction and
reinsertion separately from repeated traversal after turnover. Keep cardinality
fixed, verify final contents and all visit counts and checksums, and use an
odd held-out capacity. The handwritten reference may use unordered traversal
for the order-independent sum. Validate live iterator order in Windows acceptance.
