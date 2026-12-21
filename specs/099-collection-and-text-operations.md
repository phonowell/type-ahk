# 099 · Collection and text operations

| ID | Expected behavior |
| --- | --- |
| CT1 | Array.of constructs an array from its arguments. Shift, unshift, splice, reverse, fill and copyWithin mutate the original array and return the specified result. Splice and indexed moves preserve holes. CopyWithin handles overlapping ranges. |
| CT2 | ToReversed, toSpliced and with copy the source and read holes as undefined. These methods validate the result length before copying and append in order even beyond the dense allocation threshold. Relative indexes and missing arguments follow the ECMAScript rules, including the difference between omitted and explicit undefined delete counts. |
| CT3 | String supports replace with text, regular expressions and callable replacements, search preserving RegExp lastIndex, trimStart and trimEnd, UTF-16 well-formedness, and the four Unicode normalization forms. |
| CT4 | Direct array method calls and dynamic array dispatch use the same mutation helpers. Windows differential tests check results, holes, exceptions, aliases, and callback side effects against Node.js. |

Collection helpers use type-ahk's array representation. Text normalization uses Windows NormalizeString. Regular expressions use the pattern support in spec 068.
