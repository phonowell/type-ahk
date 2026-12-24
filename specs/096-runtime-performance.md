# 096 · Runtime performance

Numeric updates and compound arithmetic may use native floating-point operations when the operands are already JavaScript numbers. Coercion, BigInt, evaluation order and used postfix results retain their existing behavior. A for loop without a continue targeting that loop may emit the step after its body. Numeric loops evaluate each iteration in source order.

Number keys in Map and Set use a representation that avoids decimal number formatting. Key equality remains SameValueZero, and key types remain distinct. Clear releases the old entries and preserves the behavior of active iterators and forEach callbacks. Completed iterators remain completed.

Array reductions bind their callback receiver once per invocation. Sparse elements, mutation during traversal, negative zero, NaN and Infinity retain their JavaScript behavior.

| ID | Expected behavior |
| --- | --- |
| PF1 | Numeric steps and compounds preserve operand evaluation order and coercion, including when the right-hand side reassigns the destination. Used postfix expressions produce the original numeric value. |
| PF2 | Nested and labeled continue still run the correct loop step. Loops without such a jump use the simpler condition and step layout. |
| PF5 | Numeric loops emit their individual updates, preserving left-to-right rounding on fractional values and sums outside the exact integer range. |
| PF3 | Map and Set distinguish Number, Boolean, BigInt and String keys, preserve adjacent fractional numbers, coalesce NaN and signed zero, and traverse correctly after clear and reinsertion. |
| PF4 | Windows benchmarks record execution latency together with output bytes, cold startup and idle memory. Runtime output remains verified against Node.js and compared to handwritten AHK. |

Array callback methods may bind the receiver once per method invocation. Direct slice and reduce calls emit only their required runtime helpers. Dynamic dispatch keeps the supported array methods available.

| ID | Expected behavior |
| --- | --- |
| PF6 | Direct slice and reduce calls preserve holes and traversal semantics without pulling in unused array methods. Shared Map aliases observe updates and deletion in the same insertion order. |
| PF7 | Benchmark coverage includes runtime-provided inputs and an alternate workload with callback mutation and mixed key types. Optimized handwritten AHK includes a fused array traversal. All numeric implementations perform the measured iterations. |

The JSON parser reads ordinary string spans in chunks, while the serializer directly quotes strings that require no escaping. Escaped UTF-16, invalid input positions and the existing parsing and serialization rules remain in effect. The stable sort comparator consumes numeric results directly and uses ordinary coercion for other results.

| ID | Expected behavior |
| --- | --- |
| PF8 | The default generated workspace configuration program validates, filters, sorts and rewrites real JSON files. Windows measurements cover complete process latency, artifact bytes and process resources, and compare identical output across compiler revisions. |
| PF9 | JSON string spans preserve UTF-16 and escape semantics. A numeric sort comparator and a comparator that requires coercion preserve stable order. |
| PF10 | JSON parsing shares the input buffer across nested values and bounds scanning and validation to the current token. Decimal and exponent parsing, escaped UTF-16, raw control rejection and malformed numbers retain their JSON behavior. |
| PF11 | Reading an own data property can use the backing map directly. Own undefined values shadow the prototype, deleting a property restores prototype lookup, and accessor calls retain the original receiver. |
| PF12 | Literal split checks for embedded NUL once before using native string operations. It preserves case-sensitive delimiters, empty fields and JavaScript limit semantics. Embedded NUL and lone surrogates remain valid UTF-16 code units. |
| PF13 | ASCII case conversion may use locale-independent native casing. Non-ASCII input retains the pinned Unicode mappings, including expansions and contextual lowercase. |
| PF14 | Literal replacement reuses the UTF-16 bounds and embedded-NUL check across matches. Trimming uses the ECMAScript whitespace set and preserves other UTF-16 code units. |
| PF15 | String split, search, replacement and RegExp match iteration include only their required runtime helpers. Programs using only split omit replacement processing and callable replacement support. |
| PF16 | The compiler may emit native compound updates for lexical bindings proved to hold a Float on all incoming paths. Loops retain individual updates, rounding and postfix values. Captured bindings and writes with unknown representations retain coercion. |
| PF17 | Array reduction selects its starting accumulator and direction before calling the reducer. It still reads each eligible index after earlier callbacks, honors the initial length, and distinguishes a missing initial value from explicit undefined. |
| PF18 | Array traversal may call an inline arrow with an element alone when the arrow has at most one parameter and has no rest parameter. Callback order, holes, source mutations and callbacks that observe indices or the receiver array are preserved. The compiler may omit source metadata for inline arrows used exclusively by the traversal. When an output needs both variants of a method, they may share the general traversal. |
| PF19 | Synchronous array traversal evaluates its input once and uses the current length and value at each position. Empty positions consult the array prototype and produce undefined when no property is found. Appends, deletions, length changes, nested iteration and labeled jumps keep their JavaScript behavior. |
| PF20 | A synchronous for-of with a simple lexical binding can retain Float facts that agree at entry and on every back edge. Iteration values start with unknown representation. An already-lowered numeric addition, subtraction or multiplication with a Float operand yields a Float on normal completion. Changes to bindings, coercion, evaluation order and intermediate rounding remain observable. |
| PF21 | A binary expression may omit saving an already-initialized lexical binding when its right operand consists of primitive literals, variable reads and native arithmetic. Right-hand calls, accessors, writes and suspended expressions retain the read-before-evaluate order. |
| PF22 | Array sorting gathers values before calling the comparator and may use the sorted work array directly for a copying sort. Stable order, holes, undefined values and writes to an in-place target changed by the comparator retain their existing semantics. |
| PF23 | Map and Set may shorten their internal key encodings and reuse the lookup index during writes. Key encodings preserve signed zero, NaN, small and large numbers, fractions, booleans, strings, BigInt and object identity as specified by SameValueZero. |
| PF24 | Proven Float values carry into try blocks. A catch or finally block starts with conservative facts because any earlier operation may have failed. Direct native numeric calls and reads that are already converted to Float can establish Float facts on success. Optional access, unknown returns, writes and changes in representation retain runtime checks. |
| PF25 | Default array sort may compare primitive strings without string coercion. Embedded NULs and UTF-16 ordering are preserved. Other operands still undergo string coercion in order and may have side effects or throw. |
| PF26 | Primitive strings can bypass coercion. Literal split evaluates its limit before coercing a non-string separator, even if the limit is zero. Reverse search may use native ordinal search. Search bounds apply to the start of a match, including overlapping matches. Embedded NULs and lone surrogates retain their UTF-16 behavior. |
| PF27 | An initialized, uncaptured lexical binding can be read without a temporary across a direct numeric native call or member read whose arguments contain no writes. Captured and exported bindings, expressions with writes, and suspended evaluation retain their source order. |
| PF28 | A lexical counter starting at zero with a fixed safe integer upper bound may use a native counted loop. This requires a body that cannot change or capture the counter or indirectly change the native loop index. Each iteration reads the corresponding JavaScript number and executes its own arithmetic. |
| PF29 | Map and Set can consume ordinary arrays directly during construction. They still read the current length and each value in order, including undefined values from holes. Other iterators retain their normal iteration and cleanup. |
| PF30 | Map and Set share collection initialization. Each constructor retains its own entry validation and value handling. An omitted, null or undefined source creates an empty collection, and a signed zero stored by Set is observed as positive zero. |
| PF31 | Number division with a nonzero numeric literal divisor can use native floating-point division. Division by zero and dynamically coerced operands retain their JavaScript behavior. |
| PF32 | The runtime may reuse lazily initialized representations for NaN, both infinities and negative zero. Each call returns a Number with the same observable value. |
| PF33 | On Windows x64, remainder with two Number operands and a nonzero divisor may use native floating-point remainder. NaN, infinity, subnormals and signed zero retain their JavaScript behavior. Number division by zero determines the infinity sign from both operands. |
| PF34 | An ordinary array can read a present numeric index directly when it has no custom property descriptors. Holes, inherited indices, accessors, fractional keys and other receivers use property lookup. Array slicing preserves holes and reads each present value once. |
| PF35 | Collection intrinsics may call fixed native methods with declared argument counts. Prototype and instance overrides are resolved before arguments. Receiver checks, omitted arguments and the optional second argument to forEach retain their existing behavior. |
| PF36 | A present numeric array index with default attributes can be updated directly. Writes to holes and custom descriptors still honor inherited setters, length and extensibility. |
| PF37 | String and Symbol property keys need no conversion. Safe integer Numbers can use exact decimal conversion, including positive zero output for negative zero. Fractions, non-finite numbers and unsafe integers retain Number formatting. |
| PF38 | Calls to runtime intrinsic functions may invoke their implementation directly after the method has been resolved. Receiver checks, borrowed methods and ordinary callable values retain their existing behavior. |

Repeated character sets share bounded immutable bitmaps. Dense array searches
resume ordinary lookup at a hole. Forward integer view copies over distinct buffers
can copy bytes in bulk, retaining the final counter and clipping short destinations.
Overlapping views still copy in ascending index order.

Generated script-global programs disable AutoHotkey line history to reduce
interpreter overhead. Primitive string concatenation, in-range numeric indexing
and percent-encoded bytes avoid intermediate conversions.
A returned tag in tail position uses the trampoline on identity match and dynamic invocation otherwise.

A bounded script loop can evaluate a closed prefix in local scalar slots while a
continue guard holds. Every external input and output must be guarded. Only total
byte-to-string functions over literal tables can be cached. If an operation throws
or the guard fails, resume ordinary execution at the first uncommitted iteration.

Contiguous number stores to a plain array may be batched before a fixed index
check. Execute the boundary iteration normally. Recheck the receiver, indexed
prototypes and numeric inputs after each branch.

PF38. Dynamic reads may classify keyed collections before unrelated receiver
checks. Convert computed property keys exactly once before checking for own
members or prototype overrides. Resolve the current descriptor on every read,
including after a key conversion changes the prototype. Preserve accessors,
receiver identity, proxy invocation and method lookup before argument evaluation.

PF39. Array map and filter may write directly into a fresh intrinsic result
within the runtime's dense storage limit. Resolve species before traversal
even for empty input. A custom constructor may expose its result to callbacks,
so define each property against the current result state in that case.
Keep holes, inherited reads, callback order and abrupt completion observable.

PF40. Use tabs for runtime helper indentation, preserving line counts and
string contents. A discarded sequence of a temporary assignment followed
by a call or assignment can emit two statements at the same source location.
Evaluate both in order, stopping on exceptions. Keep sequences used as values
intact.

PF41. Calls to Map get and set with exact arity may bypass generic invocation
after normal method resolution when both the receiver and original intrinsic
identity match. Preserve lookup before argument effects and invoke overrides,
proxies, borrowed functions and other receivers through ordinary dispatch.

PF42. Inline a directly supplied arithmetic arrow in map, filter and seeded
reduce only when its lowered return reads exclusively its simple parameters
and numeric literals. Keep each traversal separate. Resolve species once,
honor custom result descriptors, observe holes and inherited entries at
each index, and preserve the original length and arithmetic order.

PF43. Bound deleted Map and Set slots during repeated eviction and reinsertion.
Release deleted keys and values immediately. Compaction must keep insertion order
and resume suspended iterators and nested forEach traversals at the first live
insertion after the last one observed. Completed iterators stay done. Resolve
Map delete before arguments and respect instance and prototype overrides.

PF44. For an inlined arithmetic callback, traverse a plain numeric prefix
directly after species construction and only when the length is unchanged.
Skip holes only when the prototype chain has no indexed properties.
Resume at the first possible inherited index or non-number with the original length and current
accumulator or output. Never replay a prefix. Comparisons already produce
Boolean values. Keep generic remainder semantics outside the guarded path.

PF45. Resolve exact-arity Map get, set and delete calls to their unbound
implementation only when the receiver and current data property identify
the original method. Resolve before arguments. Observe getters, non-callable
replacements, own properties, prototype changes and proxies through normal
dispatch. Optional calls and spreads retain ordinary evaluation.

Generate only the resolvers used by the program. A resolved built-in or
dispatch adapter cannot itself be a recursive TypeScript function. Returning
its result must not introduce a tail-call trampoline.

PF46. Array iteration may resolve stable Map methods once for a straight-line
body with scalar arguments and no other calls. The probe must not invoke
accessors. Keep ordinary dispatch on overridden methods, mutable receivers,
holes, custom array descriptors and nonnumeric inputs. A lookup consumed by
dynamic arithmetic must execute once. Leave the fast path before coercion can
run user code. Never replay an iteration or read a method on an empty input.

A guarded read keyed by the iteration variable may use the internal integer
lookup after exact safe-integer conversion. Missing keys produce undefined.
Negative zero matches zero. Fractions, infinities, NaN and unsafe integers
resume normal lookup without truncation or replay.
