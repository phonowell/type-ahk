// @ts-nocheck

export function uncheckedRecordExtension() {
  const record = { existing: 1 }
  const absent = record.extra
  record.extra = 3
  record.extra += 1
  return [absent === undefined, record.extra, Object.hasOwn(record, 'extra')].join('|')
}
