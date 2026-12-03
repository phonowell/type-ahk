# 089 · Locale identifiers and text segmentation

- `new Intl.Locale(tag)` accepts a language tag or an existing locale. The resulting locale exposes its canonical tag, base name, language, script and region. Malformed language tags throw `RangeError`.
- `Intl.Segmenter` accepts a locale, a locale list or the default locale. It supports grapheme, word and sentence segmentation. Its results support iteration and `containing(index)` using UTF-16 indices. Word segmentation includes `isWordLike`.
- Locale matching uses lookup against the relevant service's available locales. The generated script uses Windows ICU from Windows 10 version 1903 or later. Locale data and segmentation can vary with the host ICU version. [Windows ICU documentation](https://learn.microsoft.com/en-us/windows/win32/intl/international-components-for-unicode--icu-)

| ID | Expected behavior |
| --- | --- |
| IL1 | The Node and Windows fixture compares locale parsing, canonical tags and lookup over a mixed array of tags and locale objects. |
| IL2 | The same fixture compares word and grapheme segmentation and locates segments by UTF-16 index. |
