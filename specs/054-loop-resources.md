# 054 · Resource declarations in loop headers

- A C-style loop registers the resources in its initializer once and disposes them when the loop exits.
- A for-of or for-await-of loop registers a fresh resource for each iteration. Cleanup completes before the next iteration and before iterator closure on early exit.
- Break, continue, return and throw preserve their targets and the pending completion. Async cleanup can suspend before the loop or the caller continues.

| ID | Expected behavior |
| --- | --- |
| LR1 | A Windows fixture compares resource acquisition and cleanup in C-style and for-of loops with Node.js. |
| LR2 | The same fixture compares async resource disposal, early iterator closure and ordering on abrupt exits. |
