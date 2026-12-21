# 088 · Date values and UTC conversion

- Date stores milliseconds since the Unix epoch. Construction supports the current clock, a numeric timestamp, another Date, an ISO date string, or local calendar components. The supported string grammar includes explicit UTC offsets. Local calendar conversion uses Windows time-zone rules.
- `Date.now` reads the Windows clock. `Date.UTC` normalizes calendar components and adds 1900 to year arguments from 0 through 99. `Date.parse` accepts the ISO date grammar described above.
- `getTime`, `valueOf`, the UTC field getters, `toISOString`, and `toJSON` observe the stored timestamp. Invalid dates yield `NaN` from numeric getters and `null` from `toJSON`. `toISOString` throws `RangeError` for an invalid date.

| ID | Expected behavior |
| --- | --- |
| DT1 | The value-operators fixture compares UTC normalization, offset parsing, year 0, negative timestamps, TimeClip limits, invalid dates, and construction from the Windows clock with Node on Windows. |

Parse the runtime’s local and UTC calendar strings at whole-second precision, including signed numeric zone offsets.
