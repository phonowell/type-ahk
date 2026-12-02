import { exportScript } from './archive.js'
import { isEntry, readFolder } from './project.js'

const source = document.querySelector('#source')
const output = document.querySelector('#output')
const copy = document.querySelector('#copy')
const download = document.querySelector('#download')
const status = document.querySelector('#status')
const examples = document.querySelector('#example')
const files = document.querySelector('#file')
const language = document.querySelector('#language')
const folder = document.querySelector('#folder')
const entryPicker = document.querySelector('#entry-picker')
const entries = document.querySelector('#entry')
let project = { entry: 'preview.ts', files: { 'preview.ts': source.value } }
const embedded = (id) => JSON.parse(document.getElementById(id).textContent)
const projects = new Map([['hotkey', project], ['workspace', embedded('workspace-example')]])
const workerUrl = URL.createObjectURL(new Blob([embedded('worker-source')], { type: 'text/javascript' }))
const worker = new Worker(workerUrl)
let timer
let revision = 0
let folderRevision = 0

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
  if (data.revision !== revision) return
  if (data.error || !data.result.ok) {
    showError(data.error || data.result.diagnostics.map(formatDiagnostic).join('\n'))
    return
  }
  output.value = data.result.code
  copy.disabled = false
  download.disabled = false
  status.textContent = 'Compiled'
})
worker.addEventListener('error', (error) => showError(error.message || 'The compiler worker could not start.'))

function queueCompile(delay) {
  clearTimeout(timer)
  const nextRevision = ++revision
  output.value = ''
  output.removeAttribute('data-error')
  copy.disabled = true
  download.disabled = true
  status.textContent = 'Compiling…'
  timer = setTimeout(() => worker.postMessage({ project, revision: nextRevision }), delay)
}

function showFile(name) {
  files.value = name
  source.value = project.files[name]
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
  entries.replaceChildren(...names.filter(isEntry).map((name) => new Option(name, name)))
  entryPicker.hidden = examples.value !== 'folder'
  entries.value = project.entry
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
folder.addEventListener('change', async () => {
  const selected = [...folder.files]
  folder.value = ''
  if (!selected.length) return
  const load = ++folderRevision
  try {
    const opened = await readFolder(selected)
    if (load !== folderRevision) return
    const title = selected[0].webkitRelativePath.split('/')[0]
    let option = examples.querySelector('option[value="folder"]')
    if (option) option.textContent = title
    else examples.add(new Option(title, 'folder'))
    projects.set('folder', opened)
    examples.value = 'folder'
    showProject(opened)
  } catch (error) {
    if (load === folderRevision) status.textContent = error.message
  }
})
source.addEventListener('input', () => {
  project.files[files.value] = source.value
  queueCompile(250)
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
