# 098 · Native numeric functions

By default, the Windows x64 backend can compile a closed numeric function to SSE2 instructions. The frontend identifies operations from the TypeScript tree and emits a target-independent typed representation. The backend emits no calls from machine code. Numeric operations retain binary64 precision and source evaluation order.

Eligible functions take explicitly numeric parameters and read-only standard Uint8Array inputs, return a number, and contain a loop. Local initialized bindings, arithmetic, comparisons, branches, loops and local jumps can be compiled together. Calls, escaping state, exceptions, nonnumeric values and unsupported syntax select the ordinary AHK implementation. A runtime type check and an iteration budget also select the ordinary implementation when required. Native reads use the existing byte-view storage, including its offset, and check every index before reading.

The script allocates executable storage lazily within its process. It writes bytes to read-write pages and then changes protection to execute-read. A Win32 architecture check selects the compatible ABI. A blocked allocation or a failed protection change selects ordinary AHK. Script, EXE and offline playground builds use the same automatic selection. No CLI flag, API setting or environment variable controls optimization.

| ID | Expected behavior |
| --- | --- |
| NN1 | Independent numeric functions run against runtime-provided inputs. Results match Node for arithmetic, NaN comparisons, infinity, signed zero, and loop branches. |
| NN2 | Unsupported code, inputs outside the numeric representation, an invalid byte index, or exhausted budgets use the ordinary AHK implementation. |
| NN3 | Windows benchmarks compare default builds against a baseline revision over multiple input families and capture first-call time, steady-state time, size and resident resource cost. |
| NN4 | Automatic selection also accepts counted loops updating one numeric accumulator through ordered arithmetic on the accumulator, counter and literals. Commit only after success. Keep the ordinary loop for unavailable native execution, and exclude calls, control transfers and additional writes. |
