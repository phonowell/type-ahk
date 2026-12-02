# 016 · Workspace layouts

Each configured app has a rectangle in the target monitor's work area. The launcher uses the monitor under the pointer when the palette opens. Selecting a workspace uses that same monitor.

- The catalog expresses `x`, `y`, `width` and `height` as fractions of the monitor work area. Coordinates start at the top left. Width and height must be positive and the full rectangle must fit.
- The native window adapter rounds the edges independently, so adjacent rectangles share an edge on odd-width displays. If the pointer is outside all enumerated monitor bounds, the primary monitor is used.
- The default catalog keeps the two half-width placements. A custom workspace can use any rectangles and any number of app entries.

| ID | Expected behavior |
| --- | --- |
| Y1 | A controlled workspace uses one-third and two-thirds layouts. Actual Windows bounds match the computed pixels. |
| Y2 | The stock Write workspace still opens Notepad and File Explorer in two halves. |
| Y3 | A rectangle outside the work area fails without starting or moving an app. |
