# type-ahk benchmarks

[中文](benchmarks.zh.md)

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

## Reproduce

Run `pnpm benchmark` for CLI CPU time, wall time and peak RSS, script sizes, and offline Playground size. Add `--browser` to measure when fresh output and diagnostics appear in Chromium. The browser suite requires agent-browser with a Chromium installation.

On a Windows x64 interactive desktop, set `AHK_EXE` and run `pnpm benchmark --windows`. Set `AHK2EXE` to include EXE measurements and `TYPE_AHK_JS_DLL` to include QuickJS deployment and runtime samples. The GitHub Actions **CI** workflow can run the same suite with its `benchmark` dispatch input. Its `type-ahk-benchmark-windows-x64` artifact holds the raw JSON. [CI workflow](../.github/workflows/ci.yml)

The default report is `dist/benchmark.json`. It includes the revision, environment and measurements. Use `--output` to change the location. Defaults are 20 measured samples, two warmups and a 60-second idle observation window. The Chinese report includes the complete workload definitions and measurement boundaries. [Specification](../specs/094-benchmarks.md)
