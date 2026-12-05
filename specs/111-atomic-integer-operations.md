# 111 · Atomic integer operations

| ID | Expected behavior |
| --- | --- |
| AI1 | Atomics.load and store accept the eight unclamped integer typed arrays over either kind of buffer. Store returns the coerced input and writes the element-width representation. |
| AI2 | Exchange, compareExchange, add, sub, and, or and xor return the previous value. Arithmetic and expected-value comparisons use the element's bit width. |
| AI3 | Operations validate the view and index and recheck the backing storage after argument coercion. A failed coercion or a detached or invalidated view leaves memory untouched. |

These operations are atomic across AutoHotkey callbacks within one process. Inter-agent memory ordering and lock-free queries remain in the compatibility inventory.
