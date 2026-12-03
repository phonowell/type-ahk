import { exportScript } from './archive.js'
import { createEditor } from './code-editor.js'
import { isEntry, readFolder, readProjectSnapshot } from './project.js'

const output = document.querySelector('#output')
const copy = document.querySelector('#copy')
const download = document.querySelector('#download')
const status = document.querySelector('#status')
const examples = document.querySelector('#example')
const files = document.querySelector('#file')
const language = document.querySelector('#language')
const folder = document.querySelector('#folder')
const snapshot = document.querySelector('#snapshot')
const entryPicker = document.querySelector('#entry-picker')
const entries = document.querySelector('#entry')
const embedded = (id) => JSON.parse(document.getElementById(id).textContent)
let project = embedded('hotkey-example')
const projects = new Map([['hotkey', project], ['workspace', embedded('workspace-example')]])
const workerUrl = URL.createObjectURL(new Blob([embedded('worker-source')], { type: 'text/javascript' }))
const worker = new Worker(workerUrl)
let timer
let revision = 0
let folderRevision = 0
let requestId = 0
let diagnostics = []
const requests = new Map()

const editor = createEditor(document.querySelector('#source'), {
  change(source) {
    project.files[files.value] = source
    queueCompile(250)
  },
  query(kind, position) {
    const currentRevision = revision
    const file = files.value
    const id = ++requestId
    return new Promise((resolve) => {
      requests.set(id, (result) => resolve(currentRevision === revision && file === files.value ? result : null))
      worker.postMessage({ requestId: id, revision, project, kind, file, position })
    })
  },
  navigate({ file, from }) {
    showFile(file)
    editor.reveal(from)
  },
})

function showError(message) {
  output.value = message
  output.setAttribute('data-error', '')
  status.textContent = 'Compilation failed'
}

function formatDiagnostic({ file, line, column, code, message }) {
  const location = file && line !== undefined ? [file, line, column].join(':') : file
  return [location, code, message].filter(Boolean).join(' ')
}

worker.addEventListener('message', ({ data }) => {
  URL.revokeObjectURL(workerUrl)
  if (data.requestId !== undefined) {
    requests.get(data.requestId)?.(data.result ?? null)
    requests.delete(data.requestId)
    return
  }
  if (data.revision !== revision) return
  diagnostics = data.result?.diagnostics ?? []
  editor.diagnostics(diagnostics)
  if (data.error || !data.result.ok) {
    showError(data.error || data.result.diagnostics.map(formatDiagnostic).join('\n'))
    return
  }
  output.value = data.result.code
  copy.disabled = false
  download.disabled = false
  status.textContent = 'Compiled'
})
worker.addEventListener('error', (error) => {
  for (const finish of requests.values()) finish(null)
  requests.clear()
  showError(error.message || 'The compiler worker could not start.')
})

function queueCompile(delay) {
  clearTimeout(timer)
  const nextRevision = ++revision
  diagnostics = []
  queueMicrotask(() => {
    if (nextRevision === revision) editor.diagnostics(diagnostics)
  })
  output.value = ''
  output.removeAttribute('data-error')
  copy.disabled = true
  download.disabled = true
  status.textContent = 'Compiling…'
  timer = setTimeout(() => worker.postMessage({ project, revision: nextRevision }), delay)
}

function showFile(name) {
  files.value = name
  editor.open(project, name)
  editor.diagnostics(diagnostics)
  if (name.endsWith('.ahk')) {
    language.textContent = 'Handwritten AutoHotkey'
  } else {
    language.textContent = name.endsWith('.json') ? 'Project configuration' : 'TypeScript'
  }
}

function showProject(next) {
  project = next
  const names = Object.keys(project.files)
  files.replaceChildren(...names.map((name) => new Option(name, name)))
  entries.replaceChildren(...names.filter((name) =>
    isEntry(name) && (name === project.entry || !name.split('/').includes('node_modules')),
  ).map((name) => new Option(name, name)))
  entryPicker.hidden = examples.value !== 'folder'
  entries.value = project.entry
  diagnostics = []
  showFile(project.entry)
  queueCompile(0)
}

examples.addEventListener('change', () => showProject(projects.get(examples.value)))

files.addEventListener('change', () => showFile(files.value))
entries.addEventListener('change', () => {
  project.entry = entries.value
  showFile(project.entry)
  queueCompile(0)
})
document.querySelector('#open-folder').addEventListener('click', () => folder.click())
document.querySelector('#open-project').addEventListener('click', () => snapshot.click())

async function openProject(title, read) {
  const load = ++folderRevision
  try {
    const opened = await read()
    if (load !== folderRevision) return
    let option = examples.querySelector('option[value="folder"]')
    if (option) option.textContent = title
    else examples.add(new Option(title, 'folder'))
    projects.set('folder', opened)
    examples.value = 'folder'
    showProject(opened)
  } catch (error) {
    if (load === folderRevision) status.textContent = error.message
  }
}

folder.addEventListener('change', async () => {
  const selected = [...folder.files]
  folder.value = ''
  if (!selected.length) return
  await openProject(selected[0].webkitRelativePath.split('/')[0], () => readFolder(selected))
})
snapshot.addEventListener('change', async () => {
  const file = snapshot.files[0]
  snapshot.value = ''
  if (file) await openProject(file.name, () => readProjectSnapshot(file))
})
copy.addEventListener('click', async () => {
  const copiedRevision = revision
  try {
    await navigator.clipboard.writeText(output.value)
    if (copiedRevision === revision) status.textContent = 'Copied'
  } catch {
    if (copiedRevision !== revision) return
    output.select()
    status.textContent = 'Script selected. Use your copy shortcut.'
  }
})
download.addEventListener('click', () => {
  let file
  try {
    file = exportScript(project, output.value)
  } catch (error) {
    status.textContent = error.message
    return
  }
  const url = URL.createObjectURL(new Blob([file.bytes], { type: file.type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.filename
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
})
showProject(project)
