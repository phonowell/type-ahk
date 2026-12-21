import { uncheckedOperations, uncheckedRecordExtension } from './unchecked.ts'

export function ownPropertyObservation(): string {
  const boxed = new String('abc')
  Object.defineProperty(boxed, '5', { value: 'de' })
  if (Object.getOwnPropertyNames(boxed).join() !== '0,1,2,5,length') throw new Error('string index order')
  const callable: any = () => 1
  callable.a = 1
  Object.defineProperty(callable, 'length', { enumerable: true })
  if (Object.keys(callable).join() !== 'length,a') throw new Error('callable key order')
  const array = [10, , 30]
  const typed = Uint8Array.of(5, 8)
  const regexp = /x/g
  const has = Object.prototype.hasOwnProperty
  const enumerable = Object.prototype.propertyIsEnumerable
  const arrayDescriptors: Record<string, PropertyDescriptor> = Object.getOwnPropertyDescriptors(array)
  const length = arrayDescriptors.length
  const index = Object.getOwnPropertyDescriptor('abc', 1)!
  const typedDescriptor = Reflect.getOwnPropertyDescriptor(typed, '1')!
  const patternIndex = Object.getOwnPropertyDescriptor(regexp, 'lastIndex')!
  const named = Symbol('x')
  const nameless = Symbol()
  const dynamic: any = named
  const join = Array.prototype.join
  const push = Array.prototype.push
  const joined = join.call(array, '/')
  push.call(array, 40)
  return [
    array.join === join, array.push === push, joined, array[3],
    has.call(array, '0'), has.call(array, '1'), has.call(array, 'length'),
    enumerable.call(array, '0'), enumerable.call(array, 'length'),
    length.value, length.writable, length.configurable, length.enumerable,
    index.value, index.writable, index.configurable, index.enumerable,
    typedDescriptor.value, typedDescriptor.writable, typedDescriptor.configurable, typedDescriptor.enumerable,
    Object.hasOwn(typed, '2'), Object.hasOwn(typed, '1'), patternIndex.value, patternIndex.configurable,
    named.description, nameless.description === undefined, dynamic.description, uncheckedRecordExtension(), uncheckedOperations(),
  ].join('|')
}
