import { ExitApp } from 'type-ahk/ahk'
import { failAtRuntime } from './dependency.js'
import { ReportRuntimeErrors } from './errors.ahk'

ReportRuntimeErrors()
ExitApp(failAtRuntime())
