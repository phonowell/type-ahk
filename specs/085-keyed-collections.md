# 085 · Map and Set

`new Map` and `new Set` create insertion-ordered collections. Their optional initial values come from synchronous iterables. Keys follow SameValueZero equality. Object keys preserve identity and symbols stay distinct. Updating a key keeps its original position. Removing and reinserting it appends a new entry.

`size`, `has`, `delete`, `clear`, `keys`, `values`, `entries` and `forEach` follow JavaScript behavior for compiled values. Maps provide `get` and `set`. Sets provide `add`. Default iteration yields entries for maps and values for sets. Iterators observe insertions and deletions until they finish.

| ID | Expected behavior |
| --- | --- |
| KC1 | Windows differential cases check key equality, mutation, insertion order, iterator consumption and callback receivers. |
| KC2 | CLI and offline preview compile the same cases. |
| KC3 | Instance properties and prototype accessors can override methods. The method is resolved before evaluating arguments and the getter receives the original collection. |
| KC4 | Collection iterators return themselves from their well-known iterator method and remain consumable through a structurally typed iterator reference. |

[ECMAScript keyed collections](https://tc39.es/ecma262/multipage/keyed-collections.html)

Constructors capture the receiver's adder before acquiring the iterator. Map entries use ordinary Get for 0 then 1. Abrupt entry reads and adder calls close the iterator once and preserve the original exception, including for weak collections.
