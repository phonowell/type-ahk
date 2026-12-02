# 083 · Prototype mutation on class objects

`Object.setPrototypeOf` updates prototype links between compiled class instances, their prototype objects and constructors. Subsequent reads, calls, `instanceof` checks and reflection use the updated link. Own data and private membership stay with the receiver. Existing aliases observe the change and a rejected cycle leaves the previous link intact.

Setting an object's prototype to its current value returns the receiver. Prototype changes require chains compatible with the AutoHotkey object type. Replacing a class object's prototype with a record or null raises a runtime error.

| ID | Expected behavior |
| --- | --- |
| CM1 | A Windows differential fixture replaces an instance's prototype, preserves own fields and checks methods, accessors, `instanceof` and prototype identity. |
| CM2 | The fixture rewires a class prototype and a constructor's static prototype, checks existing instances, accepts the current prototype and rejects cycles. |
| CM3 | CLI and offline preview emit equivalent AHK for the same operations. |

[ECMAScript Object.setPrototypeOf](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.setprototypeof)
