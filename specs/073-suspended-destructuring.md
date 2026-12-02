# 073 · Suspension in destructuring

Binding and assignment patterns can suspend in computed keys, assignment receivers and indices, and default expressions when their enclosing function or module permits `await` or `yield`. Destructuring reads each value once and resumes at the same position. Defaults suspend only when the extracted value is undefined. Assignment expressions return the original source.

An array pattern keeps its synchronous iterator open while suspended. An assignment target's reference is evaluated before the corresponding iterator read. A rejection or generator throw closes any unfinished iterators in innermost-first order and preserves the original error if closing also fails. A generator return closes the same iterators and propagates a close failure. An iterator read failure follows the iterator completion rules in [059 Iterable destructuring](059-iterable-destructuring.md).

| ID | Expected behavior |
| --- | --- |
| SD1 | Awaited defaults and assignment keys preserve source identity, reference order, and exactly one read per element. |
| SD2 | Yielded defaults receive the sent value. Returning or throwing while suspended closes nested iterators from the inside out. |
| SD3 | Rejection and generator throw take precedence over iterator close failures. A close failure during a normal or returned completion propagates. |

[ECMAScript destructuring assignment](https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-iterator-destructuring-assignment-evaluation)
