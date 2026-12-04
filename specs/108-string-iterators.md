# 108 · String iteration and regular expression matches

| ID | Expected behavior |
| --- | --- |
| SI1 | Explicit string iteration yields Unicode code points in order and then remains complete. |
| SI2 | `String.prototype.matchAll` accepts a compiled global regular expression and returns a lazy iterator with captures and match offsets. Iteration starts at the original lastIndex and uses independent state. |
| SI3 | Empty global matches advance by a code unit or a Unicode code point according to the pattern flags. Passing a nonglobal regular expression throws TypeError. |

Runtime regular expression construction, custom matching methods and constructor species remain covered by the compatibility inventory.
