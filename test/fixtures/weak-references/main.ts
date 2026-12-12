import { FileAppend } from 'type-ahk/ahk'

let cleaned = ''
const registry = new FinalizationRegistry<string>(held => { cleaned += held })
const token = Symbol('token')

function allocate(): WeakRef<object> {
  const target = {}
  registry.register(target, 'collected')
  registry.register(target, 'cancelled', token)
  return new WeakRef(target)
}

const weak = allocate()
const sameJob = weak.deref() !== undefined
const removed = registry.unregister(token) && !registry.unregister(token)
const symbol = Symbol('weak')
const symbolRef = new WeakRef(symbol)
const symbolIdentity = symbolRef.deref() === symbol
const tag = Object.prototype.toString.call(weak) === '[object WeakRef]' &&
  Object.prototype.toString.call(registry) === '[object FinalizationRegistry]'
const prototype = Object.getPrototypeOf(weak) === WeakRef.prototype &&
  Object.getPrototypeOf(registry) === FinalizationRegistry.prototype
let registeredRejected = false
try { new WeakRef(Symbol.for('registered')) } catch (error) { registeredRejected = error instanceof TypeError }
let receiverRejected = false
try { WeakRef.prototype.deref.call(new Proxy(weak, {})) } catch (error) { receiverRejected = error instanceof TypeError }

async function afterJobs(): Promise<void> {
  await undefined
  await undefined
  FileAppend(`${sameJob}/${removed}/${symbolIdentity}/${tag}/${prototype}/${registeredRejected}/${receiverRejected}/${weak.deref() === undefined}/${cleaned}`, '*')
}

afterJobs()
