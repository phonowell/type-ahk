# 089 · Internationalization

- `new Intl.Locale(tag)` accepts a language tag or an existing locale. The resulting locale exposes its canonical tag, base name, language, script and region. Malformed language tags throw `RangeError`.
- `Intl.Segmenter` accepts a locale, a locale list or the default locale. It supports grapheme, word and sentence segmentation. Its results support iteration and `containing(index)` using UTF-16 indices. Word segmentation includes `isWordLike`.
- `Intl.ListFormat` accepts a locale or locale list and supports conjunction, disjunction and unit formats in long, short and narrow styles. It formats an iterable of strings and returns element and literal fields from `formatToParts`. List formatting follows the host ICU's list patterns.
- `Intl.NumberFormat` formats numbers and BigInts through ICU. It supports decimal, currency, percent and unit styles, standard, scientific, engineering and compact notation, digit limits, grouping, and sign display including `negative`. `Number.prototype.toLocaleString` and `BigInt.prototype.toLocaleString` use the same formatter. BigInt formatting preserves all decimal digits before rounding.
- `Intl.DateTimeFormat` uses ICU component patterns and interval formatting with named time zones and the six `timeZoneName` widths. Range parts preserve the full formatted text. ICU 64 exposes only individual interval field positions, so compressed ranges infer field sources from the formatted endpoints. Date and time style presets remain outside the supported options.
- `Intl.supportedValuesOf` returns sorted canonical identifiers for calendars, collations, currencies, numbering systems, time zones and sanctioned measurement units. The available values reflect the host ICU and its time zone data.
- The Date locale methods and String locale casing and comparison accept locale objects and lists. `Intl.Collator` supports collation strength, punctuation handling, numeric ordering and case order. `Intl.PluralRules` selects cardinal or ordinal categories using the configured digit limits and rounding mode. Its range selection uses ICU plural range data when the host exposes it and defaults to `other` for differing rounded endpoints on older hosts. `Intl.RelativeTimeFormat` formats numeric and idiomatic offsets in long, short and narrow styles and provides numeric fields and literals through `formatToParts`.
- Locale matching uses lookup against the relevant service's available locales. The generated script uses Windows ICU from Windows 10 version 1903 or later. Locale data and segmentation can vary with the host ICU version. [Windows ICU documentation](https://learn.microsoft.com/en-us/windows/win32/intl/international-components-for-unicode--icu-)

| ID | Expected behavior |
| --- | --- |
| IL1 | The Node and Windows fixture compares locale parsing, canonical tags and lookup over a mixed array of tags and locale objects. |
| IL2 | The same fixture compares word and grapheme segmentation and locates segments by UTF-16 index. |
| IL3 | The same fixture compares list formatting, parts, resolved options and supported locales. |
| IL4 | The same fixture compares accounting currency, measurement units, compact notation, alternative digits, rounding and exact BigInt formatting. |
| IL5 | The same fixture checks date range parts, range text and resolved time-zone names. |
| IL6 | The same fixture checks sorting and representative values in the six Intl enumerations. |
| IL7 | The same fixture checks localized Date output, Turkish casing, collation, plural selection and relative time. |
| IL8 | The implemented Intl constructors and the namespace have stable identities and standard property descriptors. Aliases, bracket reads, prototype method extraction, receiver checks and bound format accessors work through the ordinary object and function operations. |
| IL9 | `Intl.getCanonicalLocales` canonicalizes tags, deduplicates them in input order, reads array-like inputs in index order and reports invalid tags. |
| IL10 | `Intl.NumberFormat.prototype.formatToParts` reports the ICU fields of the formatted value in UTF-16 order, including grouped digits, exponents, sign, non-finite values and literal text. Decimal strings and BigInts keep their precision before rounding in `format` and `formatToParts`. |
| IL11 | `Intl.NumberFormat` reads options once in specification order through ordinary property access. It validates currency and unit options before reading digit options. The formatter supports rounding modes, fraction-digit rounding increments, and `trailingZeroDisplay`. |
| IL12 | `Intl.DisplayNames` resolves names for languages, regions, scripts, calendars, currencies and date-time fields using ICU. The formatter validates codes by category, applies the selected fallback and exposes its resolved options. |
| IL13 | Relative time resolves the requested numbering system, preserves the numeric fields and unit names in parts, and returns one literal for an idiomatic offset. Plural rules expose the selected locale's categories and honor digit options and rounded range endpoints. Intl services validate `supportedLocalesOf` options after canonicalizing the input locales. |
| IL14 | Locale accepts language, script, region, variants and Unicode keyword options in observable order. Preserve unrelated extensions. Expose locale getters and return branded Locale instances from maximize and minimize using Windows ICU likely subtags. |
| IL15 | Number ranges validate both endpoints, retain decimal input precision and expose ICU startRange, endRange and shared spans. Scientific non-finite values omit the exponent. exceptZero uses the rounded result. |
| IL16 | Date formatting reads options in ECMA-402 order, validates component widths and style conflicts, supports offset zones, and exposes resolved calendar, numbering system and hour cycle. Date ranges reject missing endpoints before coercion. |

On Windows ICU releases without number range functions the runtime combines individually formatted parts using locale resources. Affix collapsing and approximate signs can differ from newer ICU.

Explicit combined rounding priorities `morePrecision` and `lessPrecision` still use automatic precision. [ECMA-402 NumberFormat initialization](https://402.ecma-international.org/11.0/index.html#sec-initializenumberformat)

Mixed precision requests expose both digit ranges and choose by rounding magnitude for standard, scientific and engineering notation. Nonstandard currency notation uses decimal defaults. Infinity keeps its sign with exceptZero. Regional locale lookup tries the likely script before discarding a requested region.

Canonical locale parsing validates transformed language identifiers and fields, Unicode keys and duplicate singleton extensions before ICU conversion. Language and territory aliases use Windows ICU metadata. Explicit script and region override replacement defaults, and ambiguous territories consult likely subtags.

NumberFormat and DateTimeFormat support legacy call receivers inheriting from their prototypes. Both share a non-writable, non-enumerable, non-configurable fallback symbol. Only format and resolvedOptions unwrap the fallback.

Intl option and supported value keys containing NUL cannot match a shorter valid prefix. Locale variants exclude script and region fields. Transformed fields are sorted by key, and boolean Unicode keywords omit their true value.

PluralRules reads notation and compactDisplay before digit options, exposing compactDisplay only for compact notation. DateTimeFormat preserves supported extensions when conflicting options are unsupported, reads components in specification order and matches time zone names case-insensitively. ICU compatibility identifiers outside IANA names are excluded.

Time zone enumeration includes canonical fixed offsets and shares DateTimeFormat's UTC normalization for Etc/GMT and Etc/UTC.

Collator resolves supported co, kf and kn extensions with explicit option precedence and canonical normalization. The reported regional language tag does not acquire a script merely because ICU needs one for data lookup. Thai defaults to ignoring punctuation.

Segments share branded containing and iterator methods. Borrowing containing reads the supplied Segments receiver. ListFormat rejects primitive options other than undefined. DisplayNames has length 2. The Unicode extension value yes is a true alias only for kb, kc, kh, kk and kn.

Gregorian dates use a proleptic calendar. Equal formatted endpoints collapse to a single date with shared parts. Short styles preserve the locale year width. On older ICU hosts relative times use the locale NumberFormat grouping defaults.

Date intervals compare visible fractional seconds. Distinct endpoints survive whole-second ICU interval merging. Interior literals between fields of the same endpoint retain that endpoint's source. English long automatic relative time uses “this minute” and “this hour” at either signed zero.

Use CLDR 46.1 for BCP 47 timezone and transform aliases, subdivision replacements, language variant aliases and likely subtags for und and variant replacement languages. Preserve explicit scripts, regions, variants and extensions. Regenerate the tables with `node tools/generate-locale-data.js`.

For three-letter language defaults use grouped CLDR script and region values. Minimize by maximizing first and testing language, language-region and language-script candidates in order.

Preserve explicit two-digit hour width and apply the required date or time defaults independently for Date locale methods.

Locale matching can reuse internal parsed primitive tags. Option getters and list
elements are still read on every call. Variant replacement respects subtag boundaries.
Supported values include locale-specific collations, currencies with English display
names and simple CLDR digit sets. For systems absent from Windows ICU, single-number
formatting substitutes digits after splitting fields. Indian English short decimal
compact notation includes lakh and crore. DurationFormat currently resolves locale,
numbering system and style only. Duration formatting and unit options remain unsupported.
Date, relative time and range formatting use the same fallback, translating only after field offsets have been resolved.

Short en-IN decimal compact notation uses K, L, Cr, KCr and LCr at exponents
3, 5, 7, 10 and 12. Retain LCr for larger magnitudes. Promote the scale on
rounding carry and expose the complete suffix in a single compact part.

When the ICU relative-time result API is absent, preserve the localized prefix and suffix around the original numeric span. Use NumberFormat once for either text or parts. Idioms without digits remain a single literal. Windows acceptance exercises the default script and a copy with the result API lookup disabled.

Number range parts retain the source of each grouping separator and integer segment. Relative time number parts retain grouping independently of range formatting.
