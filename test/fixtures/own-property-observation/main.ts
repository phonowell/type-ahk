import { FileAppend } from 'type-ahk/ahk'
import { ownPropertyObservation } from './scenario.js'

FileAppend(ownPropertyObservation(), '*', 'UTF-8-RAW')
