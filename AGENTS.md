# Working on type-ahk

- Develop compiler and CLI behavior from an acceptance spec in `specs/`. Update the spec and its tests whenever behavior changes.
- Keep TypeScript parsing, type checking, and symbol resolution in `src/frontend/`. The backend consumes the target representation in `src/ahk.ts`. Keep I/O at the CLI boundary.
- Specify any divergence from JavaScript and report unsupported constructs at their TypeScript source spans.
- Run `npm test` locally. Changes to generated code also need the Windows acceptance job.
