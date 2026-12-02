import { FileAppend } from 'type-ahk/ahk'
import { propertyDescriptors } from './scenario.js'

FileAppend(propertyDescriptors(), '*')
