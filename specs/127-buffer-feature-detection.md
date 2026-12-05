# 127 · Buffer feature detection

| ID | Expected behavior |
| --- | --- |
| BF1 | A member probe on an ArrayBuffer or SharedArrayBuffer resolves through the instance and its JavaScript prototype. A missing method is undefined. |
| BF2 | A guarded call of an absent method compiles and follows the guard at runtime. An optional call returns undefined and skips its arguments. An unguarded call raises TypeError. |
