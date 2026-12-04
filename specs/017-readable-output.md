# 017 · Readable collection output

The compiler prints short arrays and records on one line. Large arrays expand to one item per line, and large records expand to one field per line. Nested collections indent with their enclosing expression. AutoHotkey v2 reads the expanded text as a continuation of the same expression.

- Formatting does not change field order, expression evaluation or the generated runtime representation.
- With `--source-map`, every physical line of a generated collection statement maps to the same TypeScript statement.
- Small whole-number values use decimal literals with a fractional digit. This preserves the AutoHotkey `Float` representation used for TypeScript numbers.
- Function source capture and function string conversion are separate runtime helpers. A script that only creates callbacks needs the capture helper alone.

| ID | Expected behavior |
| --- | --- |
| O1 | The workspace catalog's generated AHK expands its large nested arrays and records, and still runs on Windows. |
| O2 | Source-map lookup on a wrapped line resolves to the record's TypeScript declaration. |
| O3 | A script with a simple callback emits compact numeric literals and omits the unused function string conversion helper. The Windows workspace and value-operators fixtures continue to exercise numeric literals and callback string conversion. |
