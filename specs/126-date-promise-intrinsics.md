# 126 · Date and Promise intrinsics

| ID | Expected behavior |
| --- | --- |
| DP1 | Date and Promise can be read as first-class constructors. Direct reads, aliases, reflection and instances share the corresponding constructor and prototype identities. |
| DP2 | Date exposes its static functions and date methods with their standard names and lengths. Borrowed methods follow receiver checks. The legacy GMT string method aliases the UTC string method. |
| DP3 | Promise exposes its static functions, species accessor and instance methods as values. The Promise constructor validates its executor and requires construction. |
| DP4 | Promise instances created by async functions and static methods expose the same prototype and constructor as instances created with `new`. |

| DP5 | Promise subclasses inherit the static methods and preserve their prototype and constructor identities. Static methods and `then` allocate via constructor-provided promise capabilities. |
| DP6 | `then` and `finally` consult the receiver's species. `catch` and `finally` invoke the observable `then` property. Promise resolution reads a thenable's `then` before queuing its invocation. |
| DP7 | Combinators obtain the receiver's `resolve` once before iteration. They preserve result and rejection order, ignore duplicate element callbacks as required by the operation, and close the iterator when resolution or callback registration throws. |
| DP8 | Date prototype setters for non-year fields read the stored time value before converting arguments. An invalid stored value returns NaN without replacing a consecutive mutation made during argument conversion. |

Promise reactions execute through the AutoHotkey timer queue. Its interaction with host events can differ from ECMAScript jobs.

Promise validates the executor before newTarget.prototype lookup. The finally fulfillment and rejection handlers are anonymous, non-constructible functions of length one.
