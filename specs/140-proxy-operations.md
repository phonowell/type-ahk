# 140 · Proxy operations

| ID | Expected behavior |
| --- | --- |
| PX1 | The Proxy constructor and `revocable` expose stable intrinsic values. A proxy reads its handler's current trap for every operation and forwards absent traps to its target. Revocation releases the handler and target and subsequently throws on intercepted operations. |
| PX2 | Reads, writes, membership, deletion, own keys, property descriptors, prototypes and extensibility use the corresponding traps through ordinary property syntax on records and through Object and Reflect. |
| PX3 | Traps receive their handler as `this`, preserve the explicit receiver and respect the invariants for locked properties and nonextensible targets. |
| PX4 | A proxy for a callable or constructible target supports the corresponding `apply` and `construct` operations and preserves the receiver, argument list and new target. |

Specialized typed array and built-in instance paths that directly access host storage still need proxy-aware lowering.

[ECMAScript Proxy internal methods](https://262.ecma-international.org/15.0/#sec-proxy-object-internal-methods-and-internal-slots)

Nested proxies forward iteration, numeric keys and descriptors to their targets. A forwarded definition of a function prototype updates its constructor slot and preserves a transition to nonwritable. Boxed strings can own numeric properties beyond their immutable text.

When a constructor prototype read produces a non-object, allocation checks for revoked proxies through bound and proxy targets before selecting the default prototype.
