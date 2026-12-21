# 077 · Object prototypes

Ordinary records can use any object or `null` as their prototype. `Object.create`, `Object.getPrototypeOf` and `Object.setPrototypeOf` preserve prototype identity. Changing a prototype takes effect for existing references to the object. An attempted cycle throws without changing the previous prototype.

`Object.setPrototypeOf` returns a non-null primitive unchanged after validating the supplied prototype. `Reflect.setPrototypeOf` requires an object receiver.

Records use `Object.prototype` by default. An object literal's noncomputed `__proto__` initializer chooses a prototype when its value is an object or `null`. A computed key named `__proto__` creates an own data property.

Reads and the `in` operator follow the chain. Inherited accessors receive the original receiver. An assignment to inherited data creates an own property. An assignment to an inherited setter invokes the setter with the original receiver. Deleting an own property can reveal an inherited one again.

Own-property checks, spread and rest use own properties. `for…in` includes enumerable inherited string keys and omits keys already seen closer to the receiver. TypeScript callers can describe a combined record shape in source when creating a record with a prototype.

| ID | Expected behavior |
| --- | --- |
| OP1 | A Windows differential fixture compares identity, inherited reads and writes, `in`, deletion and rejected prototype cycles. |
| OP2 | The fixture checks that getters, setters and inherited methods receive the original receiver. |
| OP3 | The fixture compares own properties, spread and inherited enumeration. CLI and offline preview emit the same AHK. |
| OP4 | The fixture follows mixed prototype chains through records and arrays. Array elements and length survive replacing the prototype. Reflect passes the receiver to inherited accessors and rejects changes to a non-extensible object's prototype. |
| OP5 | Computed record keys run the property-key conversion before evaluating the corresponding value. Conversion honors `Symbol.toPrimitive`, preserves symbols and accepts any primitive that can be converted to a string. |

[ECMAScript fundamental objects](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.setprototypeof)

Primitive receivers consult inherited iterator methods and inherited setters, including proxy set traps. Pass the original primitive as the receiver.
