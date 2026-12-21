# 110 · Waiting on shared integer views

| ID | Expected behavior |
| --- | --- |
| AW1 | Atomics.wait and Atomics.waitAsync validate shared Int32Array and BigInt64Array views and convert the index, expected value and timeout before checking the memory location. |
| AW2 | A mismatched value or zero timeout returns immediately. A pending asynchronous wait returns a promise that resolves on timeout or notification. |
| AW3 | Atomics.notify wakes pending waits in registration order up to the requested count. Waits on overlapping views share the same byte location. |

Waiters are scheduled within one AutoHotkey process. Separate ECMAScript agents and the inter-agent shared memory model remain in the compatibility inventory.

AW4. Snapshot the validated view length before converting the index in wait, waitAsync and notify. Growing a buffer inside index conversion does not make a previously invalid index valid. A non-shared notify uses the snapshot even if the buffer shrinks. Feature probes for missing typed array constructors may guard code reading BYTES_PER_ELEMENT without resolving that constructor at compile time.

The host may disable agent suspension. A synchronous wait then throws TypeError after validating and converting operands and before comparing memory, including zero timeouts. Async waits remain available. The Test262 host applies CanBlockIsFalse to the agent before executing the script.
