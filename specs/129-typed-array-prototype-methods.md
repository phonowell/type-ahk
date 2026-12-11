# 129 · TypedArray prototype methods

| ID | Expected behavior |
| --- | --- |
| TP1 | Typed array values resolve methods and accessors through the same shared prototype exposed by their constructors. Methods keep their identities and reject invalid receivers. |
| TP2 | Typed array instances expose the standard type tag. The shared prototype's tag getter returns undefined for other objects. The default iterator is the shared values method. |
| TP3 | Test262's detachment host hook detaches ordinary buffers through the compiled runtime. Existing views observe the detachment and subsequent view access follows the standard buffer rules. |
| TP4 | The shared `toLocaleString` method requires a valid typed array, invokes each element's numeric locale formatter with the supplied locale and options, and joins the results with commas. |
| TP5 | `map`, `filter`, `slice` and `subarray` construct through `Symbol.species`. They reject incompatible element content types and invalid result views. `toReversed`, `toSorted` and `with` allocate the default concrete typed array directly. |
