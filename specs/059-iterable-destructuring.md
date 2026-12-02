# 059 · Iterable destructuring

Array binding and assignment patterns consume synchronous iterables through their iterator, including strings, arrays, generators and the user-defined protocols in 057. The iterable is evaluated once. An assignment expression returns that original value.

Each elision advances the iterator without reading the value. Defaults run for undefined before the next element is fetched. A rest element collects the remaining values in a fresh array. An assignment target's receiver and key are evaluated before fetching that element or collecting its rest array.

Patterns close unfinished iterators, including empty patterns. Nested patterns close innermost first. Iterator step or result access failures propagate directly. If a default or assignment throws while the iterator is open, its error takes precedence over a close error. These rules follow [ECMAScript destructuring assignment](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-iterator-destructuring-assignment-evaluation).

[073 Suspension in destructuring](073-suspended-destructuring.md) defines iterator lifetime for defaults and assignment targets that contain `await` or `yield`.

| ID | Expected behavior |
| --- | --- |
| DP1 | A differential fixture covers bindings, assignment expressions, parameters, loops, and nested patterns over custom iterables, generated iterators and strings. |
| DP2 | Iterator, getter, assignment target and default side effects prove the order. Elisions and completion skip value getters. Rest drains without closing again. |
| DP3 | Early exit closes unfinished iterators, including for an empty pattern. Default and setter failures preserve their error, and failures reading an iterator result propagate without closing that iterator. |
