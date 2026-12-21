import { objectPrototypeMethodsRuntime } from './object-prototype-methods.js'
import { stringPrototypeRuntime } from './string-prototype-runtime.js'
import { regexpPrototypeRuntime } from './regexp-prototype-runtime.js'
import { regexpIntrinsicRuntime } from './regexp-intrinsic-runtime.js'
import { arrayPropertyRuntime } from './array-property-runtime.js'
import { typedArrayIndexRuntime } from './typed-array-index-runtime.js'
import { arrayLikeRuntime, arrayCallbackRuntime } from './array-like-runtime.js'
import { dateIntrinsicRuntime } from './date-intrinsic-runtime.js'
import { promiseIntrinsicRuntime } from './promise-intrinsic-runtime.js'
import type { RuntimeFunction } from '../ahk.js'
import { asyncRuntime, promiseMethodsRuntime } from './async-runtime.js'
import { promiseCombinatorRuntime } from './promise-combinator-runtime.js'
import { asyncGeneratorRuntime } from './async-generator-runtime.js'
import { generatorPrototypeRuntime } from './generator-prototype-runtime.js'
import { iteratorRuntime, patternIteratorRuntime } from './iterator-runtime.js'
import { importAttributesRuntime, importMetaRuntime, importProjectRuntime, moduleNamespaceRuntime, moduleRuntime } from './module-runtime.js'
import { generatorRuntime } from './generator-runtime.js'
import { asyncDisposalRuntime, disposalRuntime } from './disposal-runtime.js'
import { regexpMatchAllRuntime, regexpMatchRuntime, regexpRuntime } from './regexp-runtime.js'
import {
  builtinArrayClassRuntime, builtinClassRuntime, builtinErrorClassRuntime, builtinRegExpClassRuntime,
} from './builtin-class-runtime.js'
import { bigintRuntime } from './bigint-runtime.js'
import { bigintConversionRuntime } from './bigint-conversion-runtime.js'
import { atomicWaitRuntime } from './atomic-wait-runtime.js'
import { atomicIntegerRuntime } from './atomic-integer-runtime.js'
import { atomicsIntrinsicRuntime } from './atomics-intrinsic-runtime.js'
import { bigintIntrinsicRuntime } from './bigint-intrinsic-runtime.js'
import { intrinsicFunctionRuntime, mathObjectRuntime } from './math-object-runtime.js'
import { stringIntrinsicRuntime } from './string-intrinsic-runtime.js'
import { arrayIntrinsicRuntime } from './array-intrinsic-runtime.js'
import { arrayPrototypeRuntime } from './array-prototype-runtime.js'
import { scalarIntrinsicRuntime } from './scalar-intrinsic-runtime.js'
import { symbolIntrinsicRuntime } from './symbol-intrinsic-runtime.js'
import { errorIntrinsicRuntime } from './error-intrinsic-runtime.js'
import { objectIntrinsicRuntime } from './object-intrinsic-runtime.js'
import { typedArrayIntrinsicRuntime } from './typed-array-intrinsic-runtime.js'
import { binaryIntrinsicRuntime } from './binary-intrinsic-runtime.js'
import { functionPrototypeRuntime, literalFunctionRuntime, specialFunctionRuntime } from './function-prototype-runtime.js'
import { argumentsRuntime } from './arguments-runtime.js'
import { primitiveRuntime } from './primitive-runtime.js'
import { arithmeticRuntime, coercionRuntime, numericUpdateRuntime, relationalRuntime, utf16OrderRuntime } from './coercion-runtime.js'
import { numberRuntime } from './number-runtime.js'
import { classKeyRuntime, classRuntime, constructionRuntime, privateMemberRuntime } from './class-runtime.js'
import { decoratorRuntime, receiverFunctionRuntime } from './decorator-runtime.js'
import { symbolRuntime, symbolRegistryRuntime, symbolPropertiesRuntime } from './symbol-runtime.js'
import { objectConvertRuntime, prototypeRuntime } from './prototype-runtime.js'
import { descriptorRuntime } from './descriptor-runtime.js'
import { ownPropertyRuntime } from './own-property-runtime.js'
import { objectEntriesRuntime } from './object-entries-runtime.js'
import { recordRuntime } from './record-runtime.js'
import { keyedCollectionsRuntime } from './keyed-runtime.js'
import { keyedIntrinsicRuntime } from './keyed-intrinsic-runtime.js'
import { weakReferenceRuntime } from './weak-reference-runtime.js'
import { weakCollectionRuntime } from './weak-collection-runtime.js'
import { errorRuntime } from './error-runtime.js'
import { sharedBufferRuntime } from './shared-buffer-runtime.js'
import { dataViewRuntime } from './data-view-runtime.js'
import { jsonIntrinsicRuntime, jsonRuntime } from './json-runtime.js'
import { arrayMutationRuntime } from './array-mutation-runtime.js'
import { arraySortRuntime } from './array-sort-runtime.js'
import { stringUnicodeRuntime } from './string-unicode-runtime.js'
import { advanceStringIndexRuntime, stringReplaceRuntime, stringSearchRuntime, stringSplitRuntime } from './string-transform-runtime.js'
import { byteArrayRuntime } from './byte-array-runtime.js'
import { typedArrayOperationsRuntime } from './typed-array-operations-runtime.js'
import { javaScriptRuntime, javaScriptValueRuntime } from './javascript-runtime.js'
import { dateRuntime } from './date-runtime.js'
import {
  intlLocaleRuntime, intlLocalesRuntime, intlSegmenterRuntime, intlListFormatRuntime,
} from './intl-runtime.js'
import { intlNumberFormatRuntime } from './intl-number-runtime.js'
import { intlDateFormatRuntime } from './intl-date-runtime.js'
import { intlDisplayNamesRuntime } from './intl-display-names-runtime.js'
import { intlObjectRuntime } from './intl-object-runtime.js'
import { intlConstructors } from '../intl-intrinsics.js'
import { intlSupportedValuesRuntime, intlUnitsRuntime } from './intl-values-runtime.js'
import { intlCaseRuntime, intlCollatorRuntime, intlPluralRulesRuntime, intlRelativeTimeRuntime } from './intl-text-runtime.js'
import { unicodeCaseRuntime } from './unicode-case-runtime.js'
import { functionArityRuntime, functionSourceRuntime, functionToStringRuntime } from './function-source-runtime.js'
import { stringCoercionRuntime, stringOperationsRuntime } from './string-runtime.js'
import { dynamicDeleteRuntime, dynamicEnumerationRuntime, dynamicRuntime, instanceofRuntime } from './dynamic-runtime.js'
import { numberFormatRuntime } from './number-format-runtime.js'
import { globalNumberRuntime } from './global-number-runtime.js'
import { globalObjectDependencies, globalObjectRuntime, scriptGlobalRuntime } from './global-object-runtime.js'
import { uriRuntime } from './uri-runtime.js'
import { stringConstructionRuntime } from './string-construction-runtime.js'
import { recordIntegrityRuntime, reflectRuntime } from './reflect-runtime.js'
import { proxyRuntime } from './proxy-runtime.js'
import { mathRuntime } from './math-runtime.js'
import { arrayFactoryRuntime, arrayFromRuntime, arrayMethodsRuntime, arrayReduceRuntime, arraySliceRuntime, arrayCallbackCheckRuntime, objectEnumerableRuntime } from './collection-runtime.js'

const definitions: Record<RuntimeFunction, string> = {
  ...primitiveRuntime,
  looseEqual: coercionRuntime,
  arithmetic: arithmeticRuntime,
  numericUpdate: numericUpdateRuntime,
  relational: relationalRuntime,
  utf16Order: utf16OrderRuntime,
  numberSpecial: numberRuntime,
  numberFormat: numberFormatRuntime,
  math: mathRuntime,
  globalNumber: globalNumberRuntime,
  globalObject: globalObjectRuntime,
  scriptGlobal: scriptGlobalRuntime,
  uri: uriRuntime,
  stringConstruct: stringConstructionRuntime,
  recordIntegrity: recordIntegrityRuntime,
  reflect: reflectRuntime,
  proxyIntrinsic: proxyRuntime,
  symbolRegistry: symbolRegistryRuntime,
  symbolProperties: symbolPropertiesRuntime,
  primitiveOwn: `ts_runtime_primitiveOwn(value, key := unset, extra*) {
    if IsSet(key)
        ts_runtime_propertyKey(key)
    return false
  }`,
  ...recordRuntime,
  arrayFactory: arrayFactoryRuntime,
  arrayFrom: arrayFromRuntime,
  arrayMethods: arrayMethodsRuntime,
  arraySort: arraySortRuntime,
  arrayMutation: arrayMutationRuntime,
  json: jsonRuntime,
  jsonIntrinsic: jsonIntrinsicRuntime,
  stringSplit: stringSplitRuntime,
  stringReplace: stringReplaceRuntime,
  stringSearch: stringSearchRuntime,
  advanceStringIndex: advanceStringIndexRuntime,
  stringUnicode: stringUnicodeRuntime,
  dataView: dataViewRuntime,
  arrayReduce: arrayReduceRuntime,
  arraySlice: arraySliceRuntime,
  arrayCallbackCheck: arrayCallbackCheckRuntime,
  objectEnumerable: objectEnumerableRuntime,
  objectEntries: objectEntriesRuntime,
  keyedCollections: keyedCollectionsRuntime,
  keyedIntrinsic: keyedIntrinsicRuntime,
  weakCollections: weakCollectionRuntime,
  weakReferences: weakReferenceRuntime,
  errors: errorRuntime,
  setIconTip: `ts_runtime_setIconTip(text) {
    A_IconTip := text
}`,
  nativeCallback: `ts_runtime_nativeCallback(callback) {
    if !ObjHasOwnProp(callback, "ts_runtime_nativeCallback")
        callback.DefineProp("ts_runtime_nativeCallback", {Value: dispatch})
    return callback.ts_runtime_nativeCallback

    dispatch(args*) {
        for index, value in args {
            if Type(value) == "Integer"
                args[index] := Float(value)
        }
        result := callback.Call(args*)
        return result == ts_runtime_undefined() ? "" : result
    }
}`,
  nativeNumberOutput: `ts_runtime_nativeNumberOutput() {
    local output
    slot := {Ref: &output}
    slot.DefineProp("value", {Get: (*) => IsSet(output) ? Float(output) : ts_runtime_undefined()})
    return slot
}

ts_runtime_nativeOutputRef(slot) {
    if slot != ts_runtime_undefined()
        return slot.Ref
    local ignored
    return &ignored
}`,
  nativeDllCall: `ts_runtime_nativeDllCall(target, resultType, arguments*) {
    parameters := []
    for argument in arguments {
        argumentType := argument[1]
        value := argument[2]
        if argumentType == "Ptr" && Type(value) == "Float"
            value := Integer(value)
        else if argumentType == "Char" || argumentType == "UChar" || argumentType == "Short"
            || argumentType == "UShort" || argumentType == "Int" || argumentType == "UInt"
            value := Integer(value)
        parameters.Push(argumentType, value)
    }
    parameters.Push(resultType)
    return DllCall(target, parameters*)
}`,
  sharedBuffer: sharedBufferRuntime,
  byteArray: byteArrayRuntime,
  typedArrayOperation: typedArrayOperationsRuntime,
  javascriptBridge: javaScriptRuntime,
  javascriptValue: javaScriptValueRuntime,
  webView: '',
  date: dateRuntime,
  dateIntrinsic: dateIntrinsicRuntime,
  promiseIntrinsic: promiseIntrinsicRuntime,
  intlLocale: intlLocaleRuntime,
  intlLocales: intlLocalesRuntime,
  intlSegmenter: intlSegmenterRuntime,
  intlListFormat: intlListFormatRuntime,
  intlNumberFormat: intlNumberFormatRuntime,
  intlDateFormat: intlDateFormatRuntime,
  intlDisplayNames: intlDisplayNamesRuntime,
  intlObject: intlObjectRuntime,
  intlSupportedValues: intlSupportedValuesRuntime,
  intlUnits: intlUnitsRuntime,
  intlCase: intlCaseRuntime,
  intlCollator: intlCollatorRuntime,
  intlPluralRules: intlPluralRulesRuntime,
  intlRelativeTime: intlRelativeTimeRuntime,
  unicodeCase: unicodeCaseRuntime,
  functionSource: functionSourceRuntime,
  functionArity: functionArityRuntime,
  functionToString: functionToStringRuntime,
  stringCoerce: stringCoercionRuntime,
  stringOperations: stringOperationsRuntime,
  dynamicDispatch: dynamicRuntime,
  dynamicDelete: dynamicDeleteRuntime,
  dynamicEnumeration: dynamicEnumerationRuntime,
  instanceOf: instanceofRuntime,
  ...generatorRuntime,
  async: asyncRuntime,
  promiseMethods: promiseMethodsRuntime,
  promiseCombinators: promiseCombinatorRuntime,
  asyncGenerator: asyncGeneratorRuntime,
  generatorPrototype: generatorPrototypeRuntime,
  iterator: iteratorRuntime,
  runtimeClass: classRuntime,
  builtinClass: builtinClassRuntime,
  builtinArrayClass: builtinArrayClassRuntime,
  builtinRegExpClass: builtinRegExpClassRuntime,
  builtinErrorClass: builtinErrorClassRuntime,
  construct: constructionRuntime,
  receiverFunction: receiverFunctionRuntime,
  callWithReceiver: '',
  decorators: decoratorRuntime,
  wellKnownSymbol: symbolRuntime,
  objectPrototype: prototypeRuntime,
  objectPrototypeMethods: objectPrototypeMethodsRuntime,
  stringPrototype: stringPrototypeRuntime,
  objectConvert: objectConvertRuntime,
  propertyDescriptors: descriptorRuntime,
  ownProperty: ownPropertyRuntime,
  symbol: '',
  classKey: classKeyRuntime,
  privateMember: privateMemberRuntime,
  patternIterator: patternIteratorRuntime,
  moduleEvaluation: moduleRuntime,
  importAttributes: importAttributesRuntime,
  importProject: importProjectRuntime,
  importMeta: importMetaRuntime,
  moduleNamespace: moduleNamespaceRuntime,
  continuation: `class ts_runtime_Continuation {
    __New(target) {
        this.Target := target
    }
}

ts_runtime_runContinuation(result) {
    while result is ts_runtime_Continuation
        result := result.Target.Call()
    return result
}`,
  dispose: disposalRuntime,
  asyncDispose: asyncDisposalRuntime,
  regexp: regexpRuntime,
  regexpPrototype: regexpPrototypeRuntime,
  regexpIntrinsic: regexpIntrinsicRuntime,
  regexpMatch: regexpMatchRuntime,
  regexpMatchAll: regexpMatchAllRuntime,
  stringIterator: `ts_runtime_stringIterator(receiver, *) {
    return ts_runtime_StringCodePointIterator(ts_runtime_stringItems(ts_runtime_stringSource(receiver)))
}`,
  bigint: bigintRuntime,
  bigintConversion: bigintConversionRuntime,
  atomicWait: atomicWaitRuntime,
  atomicInteger: atomicIntegerRuntime,
  atomicsIntrinsic: atomicsIntrinsicRuntime,
  bigintIntrinsic: bigintIntrinsicRuntime,
  intrinsicFunction: intrinsicFunctionRuntime,
  mathObject: mathObjectRuntime,
  stringIntrinsic: stringIntrinsicRuntime,
  arrayIntrinsic: arrayIntrinsicRuntime,
  arrayPrototype: arrayPrototypeRuntime,
  scalarIntrinsic: scalarIntrinsicRuntime,
  symbolIntrinsic: symbolIntrinsicRuntime,
  errorIntrinsic: errorIntrinsicRuntime,
  objectIntrinsic: objectIntrinsicRuntime,
  typedArrayIntrinsic: typedArrayIntrinsicRuntime,
  binaryIntrinsic: binaryIntrinsicRuntime,
  functionPrototype: functionPrototypeRuntime,
  literalFunction: literalFunctionRuntime,
  specialFunction: specialFunctionRuntime,
  argumentsObject: argumentsRuntime,
  arrayLike: arrayLikeRuntime,
  arraySize: `ts_runtime_arraySize(items) {
    if ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        return Max(items.Length, items.ts_runtime_arrayPropertyState.SparseLength)
    return items.Length
}`,
  arrayProperties: arrayPropertyRuntime,
  typedArrayIndex: typedArrayIndexRuntime,
  arrayCallbacks: arrayCallbackRuntime,
  arrayGet: `ts_runtime_arrayGet(items, index) {
    if Type(items) == "Array" && Type(index) == "Float" && index >= 0 && index < 4294967295
        && (position := Integer(index)) == index && position < items.Length && items.Has(position + 1)
        && !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        return items[position + 1]
    return ts_runtime_dynamicRead(items, ts_runtime_propertyKey(index))
}`,
  arraySet: `ts_runtime_appendRange(items, first, last, cursor, limit) {
    if Type(items) != "Array" || !(first is Float && last is Float && cursor is Float && limit is Float)
        || cursor != items.Length || !(limit > cursor + 1 && last > first)
        || Abs(first) > 2147483647 || Abs(last) > 2147483647 || limit > 16777216
        || first != Floor(first) || last != Floor(last) || limit != Floor(limit)
        || ObjGetBase(items) != Array.Prototype || ObjHasOwnProp(items, "ts_runtime_arrayPropertyState")
        || ObjHasOwnProp(items, "ts_runtime_prototypeOverride") || ts_runtime_arrayHasIndexedPrototype()
        return 0
    count := Integer(Min(last - first, limit - cursor - 1, 65536))
    if items.Capacity < items.Length + count
        items.Capacity := items.Length + count
    items.Push(first)
    Loop count - 1
        items.Push(first + A_Index)
    return Float(count)
}

ts_runtime_arraySet(items, index, value) {
    if index is Float && Type(items) == "Array" && index >= 0 && index < 16777216
        && (position := Integer(index)) == index {
        if !ObjHasOwnProp(items, "ts_runtime_arrayPropertyState") {
            if position < items.Length && items.Has(position + 1)
                return items[position + 1] := value
            if ObjGetBase(items) == Array.Prototype && !ObjHasOwnProp(items, "ts_runtime_prototypeOverride") {
                static prototype := ts_runtime_builtInPrototype("Array")
                static root := ts_runtime_objectPrototype()
                if (!prototype.ArrayIndexWritesObserved && !root.ArrayIndexWritesObserved && prototype.PrototypeLink == 0)
                    || !prototype.FindOwner(String(position)) {
                    if position == items.Length
                        items.Push(value)
                    else {
                        if position > items.Length
                            items.Length := position + 1
                        items[position + 1] := value
                    }
                    return value
                }
            }
        }
        return ts_runtime_dynamicWrite(items, String(position), value)
    }
    return ts_runtime_dynamicWrite(items, ts_runtime_propertyKey(index), value)
}`,
  arrayPush: `ts_runtime_arrayPush(items, values*) {
    items := ts_runtime_arrayLike(items)
    length := ts_runtime_arrayLikeLength(items)
    if length + values.Length > 9007199254740991
        throw TypeError("Invalid array-like length")
    for index, value in values
        ts_runtime_dynamicWrite(items, String(length + index - 1), value)
    length := Float(length + values.Length)
    ts_runtime_dynamicWrite(items, "length", length)
    return length
}`,
  null: `ts_runtime_null() {
    static value := Object()
    return value
}`,
  undefined: `ts_runtime_undefined() {
    static value := Object()
    return value
}`,
  unboundName: `ts_runtime_unboundName(identifier, *) {
    throw UnsetError(identifier . " is not defined", -1)
}`,
  tailLoop: `class ts_runtime_TailCall {
    __New(args*) {
        this.Args := args
    }
}

ts_runtime_tailDynamic(current, invoke, target, receiver, args*) {
    if current == target
        return ts_runtime_TailCall(args*)
    return invoke(target, receiver, args*)
}

ts_runtime_tailInvoke(current, target, args*) {
    if current == target
        return ts_runtime_TailCall(args*)
    return target(args*)
}

ts_runtime_tailLoop(step, args) {
    Loop {
        value := step.Call(args*)
        if !(value is ts_runtime_TailCall)
            return value
        args := value.Args
    }
}`,
  immutableBinding: `ts_runtime_immutableBinding(identifier, *) {
    throw TypeError("Cannot assign to immutable binding " . identifier)
}`,
  isNullish: `ts_runtime_equalsNull(value) {
    return Type(value) == "ts_runtime_HTMLDDA" || ts_runtime_isNullish(value)
}

ts_runtime_isNullish(value) {
    return IsObject(value) && (value == ts_runtime_null() || value == ts_runtime_undefined())
}`,
  strictEqual: `ts_runtime_strictEqual(left, right) {
    if Type(left) == "ts_runtime_BigInt"
        return Type(right) == "ts_runtime_BigInt" && left.Digits == right.Digits
    if Type(left) == "String"
        return Type(right) == "String" && StrLen(left) == StrLen(right)
            && (!StrLen(left) || DllCall("msvcrt\\memcmp", "Ptr", StrPtr(left), "Ptr", StrPtr(right),
                "UPtr", StrLen(left) * 2, "CDecl Int") == 0)
    return Type(left) == Type(right) && left == right
}`,
  sameValue: `ts_runtime_sameValue(left, right) {
    if Type(left) == "Float" && Type(right) == "Float" {
        if ts_runtime_numberIsNaN(left)
            return ts_runtime_numberIsNaN(right)
        if left == 0 && right == 0
            return ts_runtime_numberNegative(left) == ts_runtime_numberNegative(right)
    }
    return ts_runtime_strictEqual(left, right)
}`,
  optionalField: `ts_runtime_optionalField(record, key) {
    return Type(record) == "ts_runtime_Proxy" || record.Has(key) ? record[key] : ts_runtime_undefined()
}`,
  arrayConcat: `ts_runtime_arrayConcat(parts*) {
    result := []
    for part in parts {
        offset := result.Length
        result.Length += part.Length
        Loop part.Length {
            if part.Has(A_Index)
                result[offset + A_Index] := part[A_Index]
        }
    }
    return result
}`,
  arrayWithHoles: `ts_runtime_arrayWithHoles(items, indices*) {
    for index in indices
        items.Delete(Integer(index) + 1)
    return items
}`,
  arrayKey: String.raw`ts_runtime_arrayKey(key) {
    if RegExMatch(key, "\A(0|[1-9][0-9]{0,9})\z") && Integer(key) < 4294967295
        return Integer(key) + 1
    return 0
}`,
  arrayHas: `ts_runtime_arrayHas(key, items) {
    if ObjHasOwnProp(items, "ts_runtime_prototypeOverride")
        return ts_runtime_dynamicHas(key, items)
    index := Type(key) == "String" ? ts_runtime_arrayKey(key) : 0
    if Type(key) == "String" && key == "length"
        return true
    if index && index <= items.Length && items.Has(index)
        return true
    state := ts_runtime_arrayProperties(items)
    return state && state.Descriptors.HasOwnKey(key) || HasProp(items, ts_runtime_classKey(key)) ||
        ts_runtime_builtInPrototype("Array").Has(key)
}`,
  stringItems: `ts_runtime_stringItems(text) {
    result := []
    offset := 1
    length := StrLen(text)
    while offset <= length {
        part := SubStr(text, offset, 1)
        code := Ord(part)
        if code >= 0xD800 && code <= 0xDBFF && offset < length {
            following := SubStr(text, offset + 1, 1)
            low := Ord(following)
            if low >= 0xDC00 && low <= 0xDFFF {
                part .= following
                offset += 1
            }
        }
        result.Push(part)
        offset += 1
    }
    return result
}`,
  arrayDelete: `ts_runtime_arrayDelete(items, key) {
    if !ts_runtime_arrayDeleteProperty(items, key)
        throw TypeError("Cannot delete a non-configurable array property")
    return true
}`,
  arrayAt: `ts_runtime_arrayAt(items, index) {
    return items.Has(Integer(index) + 1) ? items[Integer(index) + 1] : ts_runtime_undefined()
}`,
  objectPatternSource: `ts_runtime_objectPatternSource(value) {
    if ts_runtime_isNullish(value)
        throw TypeError("Cannot destructure null or undefined")
    return value
}`,
  objectRest: `ts_runtime_objectRest(source, excluded*) {
    skip := Map()
    skip.CaseSense := "On"
    for key in excluded
        skip[key] := true
    result := ts_runtime_RecordMap()
    for key in ts_runtime_objectOwnKeys(source, true) {
        if !skip.Has(key) && ts_runtime_ownEnumerable(source, key)
            result.SetData(key, ts_runtime_dynamicRead(source, key))
    }
    return result
}`,
  defineField: `ts_runtime_defineField(receiver, key, value) {
    receiver.DefineProp(key, {Value: value})
    ts_runtime_trackClassField(receiver, key)
}

ts_runtime_trackClassField(receiver, key) {
    if !ObjHasOwnProp(receiver, "ts_runtime_fieldOrder")
        receiver.DefineProp("ts_runtime_fieldOrder", {Value: {Keys: Map(), Order: []}})
    order := receiver.ts_runtime_fieldOrder
    if !order.Keys.Has(key) {
        order.Keys[key] := true
        order.Order.Push(key)
    }
}`,
  enumKey: `ts_runtime_enumKey(value) {
    return IsNumber(value) && value == Floor(value) ? String(Integer(value)) : String(value)
}`,
  template: `ts_runtime_template(site, cooked, raw, cache := unset) {
    static shared := Map()
    sites := cache ?? shared
    if !sites.Has(site) {
        ts_runtime_defineOwnDescriptor(cooked, "raw",
            Map("value", raw, "writable", false, "enumerable", false, "configurable", false))
        ts_runtime_recordIntegrity("freeze", cooked)
        ts_runtime_recordIntegrity("freeze", raw)
        sites[site] := cooked
    }
    return sites[site]
}`,
}

const dependencies: Partial<Record<RuntimeFunction, RuntimeFunction[]>> = {
  template: ['arrayProperties', 'propertyDescriptors', 'recordIntegrity'],
  objectPatternSource: ['isNullish'],
  objectRest: ['objectEntries'],
  functionArity: ['receiverFunction'],
  functionSource: ['functionArity'],
  arrayPush: ['arrayLike'],
  arrayGet: ['dynamicDispatch'],
  arraySet: ['dynamicDispatch', 'arrayLike'],
  arrayProperties: ['arraySize', 'propertyDescriptors', 'callWithReceiver', 'classKey'],
  typedArrayIndex: ['arrayKey', 'numberString', 'looseEqual'],
  arrayLike: ['dynamicDispatch', 'objectConvert', 'iterator'],
  arrayCallbacks: ['arrayLike', 'arrayCallbackCheck', 'truthy'],
  arrayFactory: ['arrayProperties', 'looseEqual', 'errors'],
  arrayFrom: ['arrayLike', 'looseEqual', 'callWithReceiver', 'optionalField', 'arrayIntrinsic'],
  arrayMethods: ['arrayLike', 'dynamicDelete', 'arrayAt', 'arrayIntrinsic', 'callWithReceiver', 'stringCoerce', 'truthy', 'arrayCallbackCheck'],
  arrayReduce: ['arrayLike', 'arrayCallbackCheck', 'callWithReceiver', 'undefined'],
  arraySlice: ['arrayLike', 'looseEqual', 'undefined'],
  objectEntries: ['propertyDescriptors', 'recordSpreadInto', 'dynamicDispatch', 'objectConvert', 'keyedCollections', 'typeOf', 'iterator'],
  objectEnumerable: ['objectEntries', 'ownProperty'],
  keyedCollections: ['iterator', 'optionalField', 'callWithReceiver', 'keyedIntrinsic'],
  keyedIntrinsic: ['keyedCollections', 'weakCollections', 'intrinsicFunction', 'objectEntries', 'wellKnownSymbol'],
  weakCollections: ['keyedCollections', 'iterator', 'dynamicDispatch', 'typeOf'],
  weakReferences: ['weakCollections', 'intrinsicFunction', 'wellKnownSymbol', 'async'],
  errors: ['looseEqual', 'optionalField', 'dynamicDispatch', 'stringCoerce', 'iterator'],
  nativeCallback: ['undefined'],
  nativeNumberOutput: ['undefined'],
  sharedBuffer: ['errors', 'binaryIntrinsic'],
  byteArray: ['typedArrayIntrinsic', 'sharedBuffer', 'arrayFrom', 'arrayAt', 'bigintConversion'],
  typedArrayOperation: ['byteArray', 'arraySort', 'truthy'],
  dataView: ['byteArray', 'truthy'],
  json: ['recordKeys', 'stringOperations', 'typeOf', 'arrayAt', 'errors', 'dynamicDispatch', 'recordSpreadInto',
    'objectEntries', 'ownProperty', 'propertyDescriptors', 'dynamicDelete'],
  jsonIntrinsic: ['json', 'intrinsicFunction', 'wellKnownSymbol'],
  stringUnicode: ['stringOperations'],
  stringSplit: ['stringOperations', 'regexpPrototype', 'bitwise', 'advanceStringIndex', 'construct', 'arrayLike'],
  stringReplace: ['stringOperations', 'regexpPrototype', 'callWithReceiver', 'typeOf', 'advanceStringIndex', 'arrayLike'],
  stringSearch: ['stringOperations', 'regexpPrototype', 'sameValue'],
  arrayMutation: ['arrayLike', 'dynamicDelete', 'errors'],
  arraySort: ['arrayLike', 'dynamicDelete', 'errors', 'undefined', 'typeOf', 'callWithReceiver', 'stringCoerce', 'utf16Order'],
  javascriptBridge: ['javascriptValue', 'byteArray'],
  javascriptValue: ['null', 'undefined', 'recordMap', 'numberString'],
  webView: ['javascriptValue', 'async', 'callWithReceiver'],
  date: ['errors', 'stringCoerce', 'dateIntrinsic'],
  dateIntrinsic: ['intrinsicFunction', 'intlDateFormat', 'dynamicDispatch', 'typeOf'],
  promiseIntrinsic: ['intrinsicFunction', 'promiseMethods', 'promiseCombinators', 'dynamicDispatch'],
  intlLocale: ['errors', 'intlLocales', 'truthy'],
  intlLocales: ['intlLocale', 'stringOperations', 'stringCoerce', 'dynamicDispatch', 'objectConvert'],
  intlSegmenter: ['intlLocales', 'recordMap', 'iterator'],
  intlListFormat: ['intlLocales', 'recordMap', 'iterator'],
  intlNumberFormat: ['intlLocales', 'intlUnits', 'recordMap', 'stringOperations'],
  intlDateFormat: ['intlLocales', 'intlNumberFormat', 'intlSupportedValues', 'recordMap', 'date'],
  intlDisplayNames: ['intlSupportedValues', 'intlLocales', 'recordMap'],
  intlObject: ['intrinsicFunction', 'wellKnownSymbol', 'intlSupportedValues', ...Object.values(intlConstructors)],
  intlSupportedValues: ['intlLocales', 'intlUnits'],
  intlCase: ['intlLocales'],
  intlCollator: ['intlSupportedValues', 'intlLocales', 'recordMap'],
  intlPluralRules: ['intlLocales', 'intlNumberFormat'],
  intlRelativeTime: ['intlLocales', 'intlNumberFormat'],
  unicodeCase: ['stringOperations'],
  dynamicDispatch: ['stringIntrinsic', 'typedArrayIndex', 'classKey', 'recordMap', 'arrayFactory', 'arrayHas', 'arrayMethods', 'arrayReduce', 'arraySlice', 'arraySort', 'arrayMutation', 'stringOperations', 'functionPrototype', 'errorIntrinsic', 'scalarIntrinsic', 'symbolIntrinsic', 'bigintIntrinsic'],
  dynamicEnumeration: ['objectEntries', 'ownProperty', 'objectPrototype'],
  dynamicDelete: ['dynamicDispatch', 'recordDelete', 'arrayDelete'],
  instanceOf: ['looseEqual', 'objectPrototype', 'truthy', 'construct', 'typeOf'],
  arrayWithHoles: ['arrayAt'],
  arrayHas: ['arrayProperties', 'arrayKey', 'classKey', 'objectPrototype'],
  arrayDelete: ['arrayProperties'],
  arrayAt: ['undefined'],
  isNullish: ['null', 'undefined'],
  runtimeClass: ['reflect', 'undefined', 'null', 'construct', 'receiverFunction', 'functionArity', 'classKey'],
  builtinClass: ['regexpIntrinsic', 'classKey', 'numberFormat', 'stringCoerce', 'arithmetic'],
  builtinArrayClass: ['builtinClass', 'arrayFactory', 'arrayAt'],
  builtinRegExpClass: ['builtinClass', 'regexp'],
  builtinErrorClass: ['builtinClass'],
  construct: ['undefined', 'runtimeClass', 'looseEqual', 'recordMap', 'callWithReceiver'],
  receiverFunction: ['undefined'],
  callWithReceiver: ['receiverFunction'],
  decorators: ['receiverFunction', 'runtimeClass', 'privateMember', 'optionalField', 'recordMap', 'wellKnownSymbol'],
  wellKnownSymbol: ['toString', 'stringCoerce'],
  symbol: ['wellKnownSymbol'],
  propertyKey: ['looseEqual'],
  classKey: ['runtimeClass', 'propertyKey', 'defineField', 'propertyDescriptors'],
  looseEqual: ['arrayLike', 'strictEqual', 'isNullish', 'iterator', 'runtimeClass', 'toString', 'bigint', 'numberSpecial', 'functionToString'],
  arithmetic: ['looseEqual', 'bitwise'],
  numericUpdate: ['looseEqual'],
  relational: ['looseEqual', 'utf16Order'],
  sameValue: ['strictEqual', 'numberSpecial'],
  numberString: ['numberSpecial'],
  numberFormat: ['numberString', 'errors', 'looseEqual', 'scalarIntrinsic'],
  globalNumber: ['stringCoerce', 'bitwise'],
  globalObject: globalObjectDependencies,
  scriptGlobal: ['globalObject', 'propertyDescriptors', 'typeOf'],
  bigintConversion: ['errors'],
  atomicWait: ['byteArray', 'async', 'bitwise', 'recordMap'],
  atomicInteger: ['byteArray'],
  atomicsIntrinsic: ['atomicInteger', 'atomicWait', 'intrinsicFunction', 'wellKnownSymbol'],
  bigintIntrinsic: ['bigintConversion', 'intrinsicFunction', 'wellKnownSymbol', 'looseEqual'],
  intrinsicFunction: ['objectPrototype'],
  mathObject: ['math', 'intrinsicFunction', 'wellKnownSymbol'],
  stringIntrinsic: ['intrinsicFunction', 'stringConstruct', 'stringPrototype'],
  arrayIntrinsic: ['intrinsicFunction', 'arrayFactory', 'arrayFrom', 'wellKnownSymbol', 'construct', 'arrayPrototype'],
  arrayPrototype: ['arrayCallbacks', 'arrayLike', 'arrayIntrinsic', 'arrayMethods', 'arrayReduce', 'arraySlice', 'arraySort', 'arrayMutation', 'arrayPush'],
  scalarIntrinsic: ['intrinsicFunction', 'objectConvert', 'arithmetic', 'globalNumber', 'numberFormat', 'truthy', 'intlNumberFormat'],
  errorIntrinsic: ['intrinsicFunction', 'errors'],
  objectIntrinsic: ['intrinsicFunction', 'objectConvert', 'objectEntries', 'objectEnumerable', 'recordIntegrity', 'sameValue'],
  typedArrayIntrinsic: ['intrinsicFunction', 'typedArrayOperation', 'arrayPrototype', 'wellKnownSymbol'],
  binaryIntrinsic: ['intrinsicFunction', 'dataView', 'wellKnownSymbol'],
  functionPrototype: ['intrinsicFunction', 'dynamicDispatch', 'typeOf', 'functionToString', 'construct', 'stringCoerce', 'strictEqual', 'errors', 'instanceOf', 'wellKnownSymbol'],
  literalFunction: ['functionPrototype', 'globalObject', 'objectConvert'],
  specialFunction: ['functionPrototype', 'generatorPrototype', 'async', 'wellKnownSymbol'],
  argumentsObject: ['intrinsicFunction', 'dynamicDispatch', 'iterator'],
  uri: ['stringCoerce', 'errors', 'intrinsicFunction'],
  stringConstruct: ['dynamicDispatch', 'errors'],
  recordIntegrity: ['propertyDescriptors'],
  reflect: ['recordIntegrity', 'propertyDescriptors', 'dynamicDelete', 'recordDelete', 'dynamicDispatch', 'typeOf', 'construct', 'intrinsicFunction'],
  proxyIntrinsic: ['reflect', 'sameValue'],
  math: ['looseEqual', 'bitwise'],
  primitiveOwn: ['propertyKey'],
  symbolRegistry: ['symbol', 'stringCoerce'],
  symbolProperties: ['symbolIntrinsic'],
  symbolIntrinsic: ['intrinsicFunction', 'symbolRegistry', 'wellKnownSymbol', 'stringCoerce'],
  bitwise: ['numberSpecial'],
  privateMember: ['isNullish'],
  optionalField: ['undefined'],
  truthy: ['isNullish'],
  typeOf: ['undefined'],
  toString: ['numberString', 'null', 'undefined'],
  stringCoerce: ['looseEqual'],
  stringOperations: ['stringCoerce', 'propertyKey', 'errors', 'regexpIntrinsic'],
  recordKeys: ['recordMap'],
  recordSpread: ['recordSpreadInto'],
  recordSpreadInto: ['recordMap', 'classKey'],
  recordMap: ['objectPrototypeMethods', 'objectIntrinsic', 'undefined', 'null', 'receiverFunction', 'propertyKey', 'arrayKey', 'ownProperty'],
  ownProperty: ['arrayProperties', 'typedArrayIndex', 'classKey', 'isNullish', 'receiverFunction', 'arrayKey', 'propertyKey', 'construct', 'functionArity'],
  objectPrototypeMethods: ['intrinsicFunction', 'objectConvert', 'typeOf', 'wellKnownSymbol', 'propertyDescriptors'],
  stringPrototype: ['intrinsicFunction', 'stringIterator', 'stringSplit', 'stringReplace', 'stringSearch',
    'stringUnicode', 'regexpMatch', 'regexpMatchAll', 'unicodeCase', 'intlCase', 'intlCollator'],
  objectPrototype: ['recordMap', 'propertyKey', 'classKey', 'isNullish', 'arrayKey', 'errorIntrinsic', 'functionPrototype', 'arrayPrototype', 'regexpPrototype'],
  objectConvert: ['recordMap', 'stringOperations'],
  propertyDescriptors: ['objectEntries', 'typedArrayIndex', 'objectPrototype', 'truthy', 'sameValue'],
  recordCall: ['receiverFunction'],
  bigint: ['errors'],
  async: ['undefined', 'isNullish', 'continuation', 'recordCall', 'promiseIntrinsic'],
  promiseCombinators: ['async', 'iterator', 'recordMap', 'errors'],
  promiseMethods: ['async', 'iterator', 'recordMap'],
  moduleEvaluation: ['async', 'errors', 'stringCoerce'],
  importAttributes: ['moduleEvaluation', 'dynamicDispatch', 'ownProperty', 'objectEntries'],
  importProject: ['importAttributes'],
  importMeta: ['recordMap', 'null'],
  moduleNamespace: ['recordMap', 'sameValue', 'wellKnownSymbol'],
  generator: ['undefined', 'continuation', 'generatorPrototype'],
  asyncGenerator: ['async', 'iterator', 'generatorPrototype'],
  generatorPrototype: ['generator', 'asyncGenerator', 'intrinsicFunction', 'wellKnownSymbol', 'iterator'],
  iterator: ['arrayLike', 'dynamicDispatch', 'recordCall', 'truthy', 'arrayAt', 'stringItems', 'wellKnownSymbol', 'typeOf', 'intrinsicFunction'],
  patternIterator: ['iterator'],
  yieldFrom: ['generator', 'iterator'],
  dispose: ['isNullish', 'errors'],
  asyncDispose: ['dispose', 'async'],
  regexp: ['null', 'undefined', 'objectPrototype', 'looseEqual', 'regexpIntrinsic', 'advanceStringIndex', 'arrayProperties', 'iterator'],
  regexpIntrinsic: ['regexp', 'intrinsicFunction', 'errors', 'stringCoerce', 'dynamicDispatch', 'wellKnownSymbol'],
  regexpPrototype: ['regexp', 'intrinsicFunction', 'stringCoerce', 'dynamicDispatch', 'typeOf', 'regexpMatch', 'regexpMatchAll',
    'stringSplit', 'stringReplace', 'stringSearch'],
  regexpMatch: ['regexp', 'stringOperations', 'advanceStringIndex'],
  regexpMatchAll: ['regexp', 'stringOperations', 'advanceStringIndex'],
  stringIterator: ['iterator', 'stringOperations'],
}

export function resolveRuntime(used: ReadonlySet<RuntimeFunction>): ReadonlySet<RuntimeFunction> {
  const all = new Set(used)
  for (const helper of all) for (const dependency of dependencies[helper] ?? []) all.add(dependency)
  return all
}

export function runtimeHelpers(all: ReadonlySet<RuntimeFunction>, classKeyTable: string): string[] {
  const output: string[] = []
  if (all.has('classKey')) output.push(classKeyTable, '')
  for (const helper of all) {
    const definition = definitions[helper]
    if (definition) output.push(definition, '')
  }
  return output
}
