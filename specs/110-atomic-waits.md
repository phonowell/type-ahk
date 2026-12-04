# 110 · Waiting on shared integer views

| ID | Expected behavior |
| --- | --- |
| AW1 | Atomics.wait and Atomics.waitAsync validate shared Int32Array and BigInt64Array views and convert the index, expected value and timeout before checking the memory location. |
| AW2 | A mismatched value or zero timeout returns immediately. A pending asynchronous wait returns a promise that resolves on timeout or notification. |
| AW3 | Atomics.notify wakes pending waits in registration order up to the requested count. Waits on overlapping views share the same byte location. |

Waiters are scheduled within one AutoHotkey process. Separate ECMAScript agents and the inter-agent shared memory model remain in the compatibility inventory.
