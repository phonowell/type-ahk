import { FileAppend } from 'type-ahk/ahk'
import { DescribeWindow as describe } from './窗口 library/windows.ahk'
import { second } from './nested/second.js'
import type { Title } from './types-only.ahk'

const title: Title = 'editor'
FileAppend(describe(title) + second() + '\n', '*', 'UTF-8-RAW')
