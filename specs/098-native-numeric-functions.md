# 098 · Native numeric functions

With `--native-numbers` (or `compile({ nativeNumbers: true })`), the Windows x64 backend can compile a closed numeric function to SSE2 instructions. The frontend identifies operations from the TypeScript tree and emits a target-independent typed representation. The backend emits no calls from machine code. Numeric operations retain binary64 precision and source evaluation order.

Eligible functions take explicitly numeric parameters and read-only standard Uint8Array inputs, return a number, and contain a loop. Local initialized bindings, arithmetic, comparisons, branches, loops and local jumps can be compiled together. Calls, escaping state, exceptions, nonnumeric values and unsupported syntax select the ordinary AHK implementation. A runtime type check and an iteration budget also select the ordinary implementation when required. Native reads use the existing byte-view storage, including its offset, and check every index before reading.

The script allocates executable storage lazily within its process. It writes bytes to read-write pages and then changes protection to execute-read. A Win32 architecture check selects the compatible ABI. A blocked allocation or a failed protection change selects ordinary AHK. Both script and EXE builds accept the option. Set `TYPE_AHK_DISABLE_NATIVE_NUMBERS=1` at runtime to use the AHK fallback for an accelerated artifact. The normal build and offline playground select ordinary AHK.

| ID | Expected behavior |
| --- | --- |
| NN1 | Independent numeric functions run against runtime-provided inputs. Results match Node for arithmetic, NaN comparisons, infinity, signed zero, and loop branches. |
| NN2 | Unsupported code, inputs outside the numeric representation, an invalid byte index, or exhausted budgets use the ordinary AHK implementation. |
| NN3 | Windows benchmarks compare both implementations over multiple input families and capture first-call time, steady-state time, size and resident resource cost. |
