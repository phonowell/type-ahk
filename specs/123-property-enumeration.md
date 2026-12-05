# 123 · Property enumeration

| ID | Expected behavior |
| --- | --- |
| PE1 | `for…in` visits enumerable string keys across the prototype chain in property order. An own key shadows the same inherited key even when the own key is non-enumerable. Null and undefined produce no iterations. |
| PE2 | Synchronous and suspended `for…in` loops skip properties deleted before their turn and preserve one evaluation of the source. The runtime snapshots candidate keys when the loop begins. |
| PE3 | `Object.keys`, `Object.values`, `Object.entries` and `Object.assign` share own-key discovery and enumerability checks for records, arrays, typed arrays, strings and class instances. Key discovery does not invoke getters. |
