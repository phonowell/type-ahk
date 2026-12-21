export function adaptDefaultHarness(name, source) {
  if (name === 'doneprintHandle.js') {
    // The Test262 host loads this script globally before running a test module.
    return source + '\nObject.defineProperty(globalThis, "$DONE", { value: $DONE, writable: true, enumerable: true });\n'
  }
  if (name === 'testTypedArray.js' || name === 'resizableArrayBufferUtils.js') {
    // ES2024 leaves this global absent. The upstream helper probes for it with typeof.
    return 'declare const Float16Array: undefined;\n' + source
  }
  if (name === 'assert.js') {
    // Preserve the upstream comparisons, exception checks, and array assertions.
    // Add type information and adapt the messages printed when assertions fail.
    return source
      .replace('function assert(', 'var assert: any = function (')
      .replace('function compareArray(', 'var compareArray: any = function (')
      .replace('typeof JSON !== "undefined"', 'true')
      .replace('message = message.toString();', 'message = String(message);')
      .replace('Array.prototype.map.call(arrayLike, String).join(", ")', 'Array.from(arrayLike, value => String(value)).join(", ")')
  }
  if (name === 'sta.js') {
    // A TS class supplies the constructor for upstream assertion failures.
    return source.replace(/function Test262Error\(message\) \{[\s\S]+?\r?\n};\r?\n\r?\n(?=function \$DONOTEVALUATE)/,
      'class Test262Error extends Error {\n' +
      '  static thrower(message) { throw new Test262Error(message); }\n' +
      '}\n\n')
  }
  return source
}

// The fixed Test262 host detaches the actual buffer observed by its views.
export function test262BufferHost(htmlDda = false, scripts = '') {
  return `
const test262TransferBuffer = ArrayBuffer.prototype.transfer;
const test262BufferDetached = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "detached")!.get!;
const $262 = {
  ${scripts}
  ${htmlDda ? 'IsHTMLDDA: HtmlDdaHost(),' : ''}
  detachArrayBuffer(buffer) {
    if (!test262BufferDetached.call(buffer)) test262TransferBuffer.call(buffer, 0);
    return null;
  }
};
`
}

// A hashbang is valid only at offset zero, including in imported fixtures.
export function prependHarness(source, prefix) {
  const first = /^#![^\r\n\u2028\u2029]*(?:\r\n|[\r\n\u2028\u2029]|$)/u.exec(source)
  if (!first) return prefix + source
  const line = first[0]
  return line + (/[^\r\n\u2028\u2029]$/u.test(line) ? '\n' : '') + prefix + source.slice(line.length)
}
