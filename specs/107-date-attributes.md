# 107 · Date fields, mutation and formatting

| ID | Expected behavior |
| --- | --- |
| DA1 | Local Date field methods and getTimezoneOffset use the Windows timezone. UTC field methods keep the UTC calendar. Invalid Date values return NaN for numeric fields. |
| DA2 | Local and UTC setters coerce their supplied fields, carry overflow across calendar boundaries, clip the resulting timestamp, mutate the receiver, and return its time. Full-year setters can recover an invalid Date. |
| DA3 | toDateString, toTimeString and toUTCString use the standard date and time fields. An invalid timestamp formats as Invalid Date. |

The timezone rules for dates outside Windows' supported year range use the same representative-year mapping as standard date construction.
