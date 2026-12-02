# 081 · Fixed targets in wildcard path aliases

Project-based dynamic imports support wildcard aliases whose replacement is a fixed path. The selected module is shared by all matching specifiers. Exact aliases and more specific wildcard prefixes retain TypeScript's precedence. Within a mapping, replacement candidates are tried in their configured order.

| ID | Expected behavior |
| --- | --- |
| FA1 | Unrestricted runtime strings matching a fixed-target alias share one lazily evaluated module. |
| FA2 | Exact matches and more specific wildcard prefixes resolve to their own modules. An unmatched specifier rejects. |
| FA3 | CLI and offline preview emit equivalent lookup behavior. |

[TypeScript module resolution](https://www.typescriptlang.org/docs/handbook/modules/reference.html#paths)
