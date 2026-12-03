export function isProjectFile(name) {
  return typeof name === 'string' && /\.(ts|ahk|json)$/.test(name) &&
    name.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\\:*?"<>|\x00-\x1f]/.test(part))
}

export function isEntry(name) {
  return isProjectFile(name) && name.endsWith('.ts') &&
    !name.endsWith('.d.ts') && !name.endsWith('.d.ahk.ts')
}

const excludedDirectories = new Set(['node_modules', 'dist', '.git'])
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

export function validateProject(project) {
  if (!object(project) || !object(project.files) || !isEntry(project.entry) || !Object.hasOwn(project.files, project.entry)) {
    throw new Error('Provide an entry TypeScript file.')
  }
  for (const [name, content] of Object.entries(project.files)) {
    if (!isProjectFile(name) || typeof content !== 'string') throw new Error('Invalid project file.')
  }
  if (project.config !== undefined &&
      (!isProjectFile(project.config) || !project.config.endsWith('.json') || !Object.hasOwn(project.files, project.config))) {
    throw new Error('Invalid TypeScript configuration file.')
  }
  if (project.links === undefined) return
  if (!object(project.links)) throw new Error('Invalid project file links.')
  for (const [name, target] of Object.entries(project.links)) {
    if (!isProjectFile(name) || Object.hasOwn(project.files, name) ||
        !isProjectFile(target) || !Object.hasOwn(project.files, target)) throw new Error('Invalid project file link.')
  }
}

export async function readProjectSnapshot(file) {
  if (file.size > 4 * 1024 * 1024) throw new Error('The project snapshot exceeds 4 MiB.')
  const project = JSON.parse(await file.text())
  validateProject(project)
  return project
}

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
    throw new Error('The selected project files exceed 4 MiB.')
  }
  const content = await Promise.all(items.map(async ({ file, name }) => [name, await file.text()]))
  return { entry, files: Object.fromEntries(content.sort(([left], [right]) => left.localeCompare(right))) }
}
