# 114 · Error constructor identity

| ID | Expected behavior |
| --- | --- |
| EI1 | The eight standard error constructors are stable callable and constructible values. Their names and lengths are available as own nonenumerable, nonwritable and configurable properties. Capturing or passing a constructor preserves its identity. |
| EI2 | Calling or constructing through an alias preserves error type, message and cause. An error matches `instanceof` through aliases of its constructor and the supported error superclasses. |
| EI3 | A standard error instance and its prototype expose the same constructor. For each standard error subtype, the constructor and prototype inherit from `Error` and `Error.prototype`, respectively. |
| EI4 | Catching an instance of a compiled subclass of `Error` preserves its immediate prototype, constructor, and message, including when the exception crosses a Promise reaction. |

The scope covers builtin errors, the corresponding native AutoHotkey failures, and the subclass behavior in EI4. Further work on built-in error reflection is tracked in the runtime coverage inventory.

SuppressedError is callable and constructible with length 3. Its error, suppressed and optional message properties are writable, configurable and nonenumerable. Error instance calls resolve toString through the current prototype.

Error subclasses create writable, configurable, non-enumerable message and cause fields.
