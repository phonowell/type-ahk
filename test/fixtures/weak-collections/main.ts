import { FileAppend } from 'type-ahk/ahk'
import { weakCollections } from './scenario'

FileAppend(weakCollections(), '*')
