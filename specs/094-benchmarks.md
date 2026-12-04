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
