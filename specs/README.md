# Specifications

| Milestone | Specification |
| --- | --- |
| 001 | [Native compiler foundation](001-native-compiler.md) |
| 002 | [Handwritten AutoHotkey libraries](002-native-libraries.md) |
| 003 | [Live compilation preview](003-live-preview.md) |
| 004 | [Windows workspace launcher](004-workspace-launcher.md) |
| 005 | [Windows executable packaging](005-executable-packaging.md) |
| 006 | [Dense arrays](006-arrays.md) |
| 007 | [Records](007-records.md) |
| 008 | [Runtime source locations](008-runtime-source-locations.md) |
| 009 | [Project configuration](009-project-configuration.md) |
| 010 | [Project preview](010-project-preview.md) |
| 011 | [Loops and string templates](011-loops-and-templates.md) |

The project aims to compile multi-file TypeScript applications to readable AutoHotkey v2 and support incremental adoption alongside handwritten AHK. Future specifications will cover collection semantics, runtime source mapping, and executable packaging. A Windows workspace launcher will exercise those features together.

Use a numbered spec to define observable behavior, compatibility, and acceptance cases. Add acceptance cases alongside the spec before implementing behavior. Record deliberate changes to the contract in the spec.
