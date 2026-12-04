# 112 · Math intrinsic identity

| ID | Expected behavior |
| --- | --- |
| MI1 | Math is a stable object with Object.prototype and the Math toStringTag. Its constants have nonenumerable, nonwritable, nonconfigurable descriptors. |
| MI2 | Each Math method is a stable callable value with its specified name, length and Function.prototype. Its descriptor on Math is writable, configurable and nonenumerable. |
| MI3 | Direct and aliased calls see the same properties. A previously captured method keeps its identity and behavior after replacement or deletion. Direct calls look up the method before evaluating arguments. |
