# 060 · Iterator result objects

Protocol methods may return class instances as well as object literals. Consumers read the public `done` and `value` properties, including inherited fields and accessors. The protocol applies JavaScript truthiness to `done` and supplies undefined for absent properties. The consumer controls when a property is read. Iterator close in a synchronous loop or pattern validates the returned object without reading either property.

Asynchronous protocol methods can resolve to the same result objects. When a synchronous iterator is adapted for asynchronous consumption, an exception from a result accessor becomes a rejected promise.

| ID | Expected behavior |
| --- | --- |
| IR1 | Synchronous iteration, spread and patterns accept class result objects and read properties in order. |
| IR2 | For-await consumes class result objects from synchronous and asynchronous iterators. A throwing result getter rejects with its original error. |
| IR3 | Built-in array, typed-array, string, Map, Set and regular expression iterators expose their shared prototype methods. The inherited `Symbol.iterator` method returns its receiver, and an incompatible receiver for `next` raises TypeError. |
| IR4 | Built-in iterators and generators return ordinary objects with writable, enumerable, configurable `value` and `done` properties in that order. |
