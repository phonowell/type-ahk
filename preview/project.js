export function isProjectFile(name) {
  return typeof name === 'string' && /\.(ts|ahk)$/.test(name) &&
    name.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\\:*?"<>|\x00-\x1f]/.test(part))
}

export function isEntry(name) {
  return isProjectFile(name) && name.endsWith('.ts') &&
    !name.endsWith('.d.ts') && !name.endsWith('.d.ahk.ts')
}

const excludedDirectories = new Set(['node_modules', 'dist', '.git'])

export async function readFolder(files) {
  const items = [...files].flatMap((file) => {
    const path = file.webkitRelativePath.split('/').slice(1)
    if (path.slice(0, -1).some((part) => excludedDirectories.has(part))) return []
    const name = path.join('/')
    return isProjectFile(name) ? [{ file, name }] : []
  })
  const entries = items.map(({ name }) => name).filter(isEntry).sort()
  const entry = ['main.ts', 'index.ts'].find((name) => entries.includes(name)) ?? entries[0]
  if (!entry) throw new Error('No TypeScript entry files in this folder.')
  if (items.reduce((bytes, { file }) => bytes + file.size, 0) > 4 * 1024 * 1024) {
    throw new Error('The selected TypeScript and AutoHotkey sources exceed 4 MiB.')
  }
  const content = await Promise.all(items.map(async ({ file, name }) => [name, await file.text()]))
  return { entry, files: Object.fromEntries(content.sort(([left], [right]) => left.localeCompare(right))) }
}
