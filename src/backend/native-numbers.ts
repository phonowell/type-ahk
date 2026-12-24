import type { NumericCondition, NumericExpression, NumericFunction, NumericStatement } from '../numeric-ir.js'

interface Label {
  position?: number
  references: number[]
}

const arithmetic = { '+': 0x58, '-': 0x5c, '*': 0x59, '/': 0x5e }
const falseComparison = { '<': 0x83, '<=': 0x87, '>': 0x86, '>=': 0x82, '==': 0x85, '!=': 0x84 }
const rejected = Symbol('native kernel exceeds its resource budget')

/** A stackless Windows x64 leaf. RCX points to caller-owned slots. */
export function encodeNumericFunction(kernel: NumericFunction): string | undefined {
  const code: number[] = []
  const literals = new DataView(new ArrayBuffer(8))
  const label = (): Label => ({ references: [] })
  const exhausted = label()

  function emit(...bytes: number[]): void {
    code.push(...bytes)
    if (code.length > 4096) throw rejected
  }
  function integer(value: number): void {
    emit(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, value >>> 24)
  }
  function relocate(reference: number, target: number): void {
    const distance = target - reference - 4
    for (let index = 0; index < 4; index++) code[reference + index] = (distance >>> (8 * index)) & 255
  }
  function bind(target: Label): void {
    target.position = code.length
    for (const reference of target.references) relocate(reference, target.position)
  }
  function jump(target: Label, opcode?: number): void {
    if (opcode === undefined) emit(0xe9)
    else emit(0x0f, opcode)
    const reference = code.length
    integer(0)
    if (target.position === undefined) target.references.push(reference)
    else relocate(reference, target.position)
  }
  function slot(opcode: number, register: number, index: number): void {
    emit(0xf2, 0x0f, opcode, 0x81 | (register << 3))
    integer(index * 8)
  }
  function literal(register: number, value: number): void {
    literals.setFloat64(0, value, true)
    emit(0x48, 0xb8) // mov rax, imm64
    integer(literals.getUint32(0, true))
    integer(literals.getUint32(4, true))
    emit(0x66, 0x48, 0x0f, 0x6e, 0xc0 | (register << 3)) // movq xmm, rax
  }
  function expression(node: NumericExpression, register: number): void {
    if (register > 5) throw rejected
    switch (node.kind) {
      case 'constant':
        literal(register, node.value)
        break
      case 'slot':
        slot(0x10, register, node.index)
        break
      case 'double-element':
      case 'byte':
        if (register === 5) throw rejected
        expression(node.index, register)
        emit(0xf2, 0x48, 0x0f, 0x2c, 0xc0 | register) // cvttsd2si rax, xmm
        emit(0xf2, 0x4c, 0x0f, 0x2c, 0x89) // cvttsd2si r9, [rcx + length]
        integer((node.view + 1) * 8)
        emit(0x4c, 0x39, 0xc8) // cmp rax, r9
        jump(exhausted, 0x83) // unsigned >= also rejects negative and indefinite conversions
        emit(0xf2, 0x48, 0x0f, 0x2a, 0xc0 | ((register + 1) << 3)) // cvtsi2sd xmm, rax
        emit(0x66, 0x0f, 0x2e, 0xc0 | (register << 3) | (register + 1))
        jump(exhausted, 0x85) // fractional index
        emit(0x4c, 0x8b, 0x81) // mov r8, [rcx + view]
        integer(node.view * 8)
        if (node.kind === 'double-element') {
          emit(0xf2, 0x41, 0x0f, 0x10, 0x04 | (register << 3), 0xc0) // movsd xmm, [r8 + rax*8]
          break
        }
        emit(0x41, 0x0f, 0xb6, 0x04, 0x00) // movzx eax, byte [r8 + rax]
        emit(0xf2, 0x0f, 0x2a, 0xc0 | (register << 3))
        break
      case 'negative':
        expression(node.value, register)
        if (register === 5) throw rejected
        literal(register + 1, -0)
        emit(0x66, 0x0f, 0x57, 0xc0 | (register << 3) | (register + 1)) // xorpd, flip the sign bit
        break
      case 'arithmetic':
        expression(node.left, register)
        expression(node.right, register + 1)
        emit(0xf2, 0x0f, arithmetic[node.operation], 0xc0 | (register << 3) | (register + 1))
        break
    }
  }
  function branch(node: NumericCondition, yes: Label, no: Label): void {
    switch (node.kind) {
      case 'boolean': jump(node.value ? yes : no); break
      case 'not': branch(node.value, no, yes); break
      case 'and':
      case 'or': {
        const next = label()
        branch(node.left, node.kind === 'and' ? next : yes, node.kind === 'and' ? no : next)
        bind(next)
        branch(node.right, yes, no)
        break
      }
      case 'compare':
        expression(node.left, 0)
        expression(node.right, 1)
        emit(0x66, 0x0f, 0x2e, 0xc1) // ucomisd xmm0, xmm1
        jump(node.operation === '!=' ? yes : no, 0x8a) // unordered
        jump(no, falseComparison[node.operation])
        jump(yes)
        break
    }
  }
  function statements(body: readonly NumericStatement[], loop?: { step: Label; exit: Label }): void {
    for (const node of body) switch (node.kind) {
      case 'store':
        expression(node.value, 0)
        slot(0x11, 0, node.index)
        break
      case 'return':
        expression(node.value, 0)
        slot(0x11, 0, 0)
        emit(0xb8, 1, 0, 0, 0, 0xc3) // mov eax, 1; ret
        break
      case 'if': {
        const yes = label(), no = label(), end = label()
        branch(node.test, yes, no)
        bind(yes)
        statements(node.yes, loop)
        jump(end)
        bind(no)
        statements(node.no, loop)
        bind(end)
        break
      }
      case 'loop': {
        const top = label(), enter = label(), step = label(), exit = label()
        bind(top)
        branch(node.test, enter, exit)
        bind(enter)
        emit(0x83, 0xea, 1) // sub edx, 1
        jump(exhausted, 0x84)
        statements(node.body, { step, exit })
        bind(step)
        statements(node.step)
        jump(top)
        bind(exit)
        break
      }
      case 'break': jump(loop!.exit); break
      case 'continue': jump(loop!.step); break
    }
  }
  try {
    emit(0xba) // mov edx, iteration budget
    integer(2_000_001)
    statements(kernel.body)
    bind(exhausted)
    emit(0x31, 0xc0, 0xc3) // xor eax, eax; ret
    return code.map((byte) => byte.toString(16).padStart(2, '0')).join('')
  } catch (error) {
    if (error !== rejected) throw error
  }
}

export const numericKernelRuntime = `ts_runtime_nativeNumberEntry(code) {
    static compatible := ts_runtime_nativeNumberArchitecture()
    if !compatible
        return 0
    size := StrLen(code) // 2
    addr := DllCall("VirtualAlloc", "Ptr", 0, "UPtr", size, "UInt", 0x3000, "UInt", 4, "Ptr")
    if !addr
        return 0
    ready := false
    try {
        Loop size
            NumPut("UChar", Integer("0x" . SubStr(code, A_Index * 2 - 1, 2)), addr, A_Index - 1)
        ready := DllCall("VirtualProtect", "Ptr", addr, "UPtr", size, "UInt", 0x20, "UInt*", &old := 0)
            && DllCall("FlushInstructionCache", "Ptr", -1, "Ptr", addr, "UPtr", size)
        return ready ? addr : 0
    } finally {
        if !ready
            DllCall("VirtualFree", "Ptr", addr, "UPtr", 0, "UInt", 0x8000)
    }
}

ts_runtime_nativeNumberArchitecture() {
    if A_PtrSize != 8
        return false
    proc := 0, system := 0
    try {
        return DllCall("IsWow64Process2", "Ptr", -1, "UShort*", &proc, "UShort*", &system)
            && (proc ? proc : system) == 0x8664
    } catch {
        return false
    }
}`

export const numericViewRuntime = `ts_runtime_nativeNumberView(frame, offset, view) {
    storage := view.Buffer.Storage
    first := view.Offset
    count := view.Count
    if !(storage is Buffer) || !(first is Integer) || !(count is Integer)
        || first < 0 || count < 0 || count > storage.Size - first
        return false
    NumPut("Ptr", storage.Ptr + first, "Double", Float(count), frame, offset)
    return true
}`
