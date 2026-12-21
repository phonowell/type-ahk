export function objectStringPrototypes(): string {
  const changed = new String('own')
  changed.toString = () => 'changed'
  if (changed.toString() !== 'changed') throw new Error('boxed string override')
  const search = { get [Symbol.match]() { throw new RangeError('match') } }
  let failures = 0
  try { ''.includes(search as any) } catch (error) { if (error instanceof RangeError) failures++ }
  try { ''.startsWith(search as any) } catch (error) { if (error instanceof RangeError) failures++ }
  try { ''.endsWith(search as any) } catch (error) { if (error instanceof RangeError) failures++ }
  if (failures !== 3) throw new Error('search protocol')
  const object = { title: 'item' }
  const proto = Object.prototype
  const tagged = { [Symbol.toStringTag]: 'Custom' }
  const toTag = proto.toString
  if (toTag.call(Boolean.prototype) !== '[object Boolean]' || toTag.call(Number.prototype) !== '[object Number]' ||
      toTag.call(String.prototype) !== '[object String]' || String.prototype.valueOf() !== '' ||
      toTag.call(Object.create(String.prototype)) !== '[object Object]') throw new Error('prototype brand')
  const names = [
    object.toString(), toTag.call(null), toTag.call(undefined), toTag.call(tagged),
    toTag.call(13), toTag.call('abc'), toTag.call([]), toTag.call(function () {}),
    toTag.call(new Date(0)), toTag.call(/a/g),
  ]
  const base = { inherited: 2 }
  const child = Object.create(base)
  const parent = Object.getOwnPropertyDescriptor(proto, '__proto__')!
  const plain = { base: true }
  parent.set!.call(plain, base)
  const values = [
    (object as any).constructor === Object, object.toString === toTag, proto.isPrototypeOf(child),
    base.isPrototypeOf(child), parent.get!.call(plain) === base, proto.valueOf.call(plain) === plain,
    toTag.name, toTag.length, proto.hasOwnProperty.length, proto.propertyIsEnumerable.call(object, 'title'),
  ]
  const stringProto = String.prototype
  const trim = stringProto.trim
  const boxed = new String(' xy ')
  const upper = stringProto.toUpperCase
  const trimLeft = (stringProto as any).trimLeft
  const iterator = stringProto[Symbol.iterator].call('😀a')
  let rejectsNumber = false
  try {
    stringProto.valueOf.call(1)
  } catch (error) {
    rejectsNumber = error instanceof TypeError
  }
  const stringEffects = [
    (' abc ' as any).trim === trim, boxed.trim === trim, trim.call(boxed), upper.call(12),
    trimLeft === stringProto.trimStart, (stringProto as any).link.call('a', 'a"b'),
    iterator.next().value, 'abcd'.slice === stringProto.slice, rejectsNumber,
  ]
  return [names.join(','), values.join(','), stringEffects.join(',')].join('|')
}
