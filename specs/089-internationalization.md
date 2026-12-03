# 089 · Internationalization

- `new Intl.Locale(tag)` accepts a language tag or an existing locale. The resulting locale exposes its canonical tag, base name, language, script and region. Malformed language tags throw `RangeError`.
- `Intl.Segmenter` accepts a locale, a locale list or the default locale. It supports grapheme, word and sentence segmentation. Its results support iteration and `containing(index)` using UTF-16 indices. Word segmentation includes `isWordLike`.
- `Intl.ListFormat` accepts a locale or locale list and supports conjunction, disjunction and unit formats in long, short and narrow styles. It formats an iterable of strings and returns element and literal fields from `formatToParts`. List formatting follows the host ICU's list patterns.
- `Intl.NumberFormat` formats numbers and BigInts through ICU. It supports decimal, currency, percent and unit styles, standard, scientific, engineering and compact notation, digit limits, grouping, and sign display through `exceptZero`. `Number.prototype.toLocaleString` and `BigInt.prototype.toLocaleString` use the same formatter. BigInt formatting preserves all decimal digits before rounding.
- Locale matching uses lookup against the relevant service's available locales. The generated script uses Windows ICU from Windows 10 version 1903 or later. Locale data and segmentation can vary with the host ICU version. [Windows ICU documentation](https://learn.microsoft.com/en-us/windows/win32/intl/international-components-for-unicode--icu-)

| ID | Expected behavior |
| --- | --- |
| IL1 | The Node and Windows fixture compares locale parsing, canonical tags and lookup over a mixed array of tags and locale objects. |
| IL2 | The same fixture compares word and grapheme segmentation and locates segments by UTF-16 index. |
| IL3 | The same fixture compares list formatting, parts, resolved options and supported locales. |
| IL4 | The same fixture compares accounting currency, measurement units, compact notation, alternative digits, rounding and exact BigInt formatting. |
